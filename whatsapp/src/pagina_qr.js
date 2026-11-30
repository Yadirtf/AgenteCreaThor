// Página local para escanear el QR desde el navegador: http://localhost:8091
import { createServer } from "node:http";
import QRCode from "qrcode";

export class PaginaQr {
  constructor() {
    this.qr = null;
    this.estado = "iniciando";
  }

  actualizar(estado, qr = null) {
    this.estado = estado;
    this.qr = qr;
  }

  async html() {
    const imagen = this.qr ? `<img alt="Código QR de WhatsApp" src="${await QRCode.toDataURL(this.qr, { width: 320, margin: 1 })}">` : "";
    const texto = {
      iniciando: "Conectando con WhatsApp…",
      qr: "Abre WhatsApp en el teléfono del número secundario → Dispositivos vinculados → Vincular un dispositivo, y escanea este código.",
      conectado: "✅ WhatsApp conectado. Ya puedes cerrar esta página.",
      desconectado: "Reconectando…",
    }[this.estado] || this.estado;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vincular WhatsApp · CreaThor</title>${this.estado === "conectado" ? "" : '<meta http-equiv="refresh" content="5">'}
<style>body{font-family:system-ui,sans-serif;background:#0a1633;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px;text-align:center}
main{max-width:420px}h1{color:#f2b23a;font-size:1.4rem}img{background:#fff;padding:12px;border-radius:16px;margin:16px auto}p{color:#c9d3ea;line-height:1.5}</style></head>
<body><main><h1>Vincular WhatsApp</h1><p>${texto}</p>${imagen}</main></body></html>`;
  }

  iniciar(puerto, log = console) {
    createServer(async (req, res) => {
      if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ estado: "ok", whatsapp: this.estado }));
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(await this.html());
    }).listen(puerto, () => log.info?.(`QR en http://localhost:${puerto}`));
  }
}
