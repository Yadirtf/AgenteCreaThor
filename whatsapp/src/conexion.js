// Conexión con WhatsApp (Baileys, número secundario vinculado por QR).
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  isJidBroadcast,
  isJidGroup,
  isJidStatusBroadcast,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { rmSync } from "node:fs";
import { join } from "node:path";
import pino from "pino";
import QRCode from "qrcode";

import { pausaEscritura, telefonoDe, textoDe } from "./formato.js";

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function conectar({ carpetaDatos, nivelLog, atencion, pagina, log = console }) {
  const carpetaAuth = join(carpetaDatos, "auth");
  const { state, saveCreds } = await useMultiFileAuthState(carpetaAuth);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: nivelLog }),
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });
  const colas = new Map(); // un mensaje a la vez por contacto, en orden

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      pagina.actualizar("qr", qr);
      log.info("Escanea el QR (también en http://localhost:8091):");
      console.log(await QRCode.toString(qr, { type: "terminal", small: true }));
    }
    if (connection === "open") {
      pagina.actualizar("conectado");
      log.info("✅ WhatsApp conectado");
    }
    if (connection === "close") {
      const codigo = lastDisconnect?.error?.output?.statusCode;
      pagina.actualizar("desconectado");
      if (codigo === DisconnectReason.loggedOut) {
        log.warn("Sesión cerrada desde el teléfono: se borra y se pedirá un QR nuevo.");
        rmSync(carpetaAuth, { recursive: true, force: true });
      } else {
        log.warn(`Conexión cerrada (${codigo ?? "?"}); reconectando…`);
      }
      await esperar(3000);
      conectar({ carpetaDatos, nivelLog, atencion, pagina, log });
    }
  });

  sock.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify") return;
    for (const m of messages) {
      const jid = m.key.remoteJid;
      if (!jid || m.key.fromMe || isJidGroup(jid) || isJidBroadcast(jid) || isJidStatusBroadcast(jid)) continue;
      const previa = colas.get(jid) || Promise.resolve();
      const siguiente = previa.then(() => atender(sock, m, atencion, log)).catch((e) => log.error(e));
      colas.set(jid, siguiente);
    }
  });
  return sock;
}

async function atender(sock, m, atencion, log) {
  const jid = m.key.remoteJid;
  const telefono = await resolverTelefono(sock, m);
  const respuestas = await atencion.responder({ contacto: jid, telefono, texto: textoDe(m) });
  if (!respuestas.length) return;
  await sock.readMessages([m.key]).catch(() => {});
  for (const texto of respuestas) {
    await sock.sendPresenceUpdate("composing", jid).catch(() => {});
    await esperar(pausaEscritura(texto));
    await sock.sendMessage(jid, { text: texto });
  }
  await sock.sendPresenceUpdate("paused", jid).catch(() => {});
  log.info(`respondido a ${telefono || jid} (${respuestas.length} mensajes)`);
}

/** WhatsApp puede ocultar el número (JID «…@lid»): se busca el número real en el mapeo LID→PN. */
async function resolverTelefono(sock, m) {
  const directo = telefonoDe(m.key.remoteJid, m.key.remoteJidAlt, m.key.senderPn);
  if (directo || !m.key.remoteJid?.endsWith("@lid")) return directo;
  try {
    const pn = await sock.signalRepository?.lidMapping?.getPNForLID(m.key.remoteJid);
    return telefonoDe(pn);
  } catch {
    return "";
  }
}
