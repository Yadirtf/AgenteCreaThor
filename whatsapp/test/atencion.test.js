import assert from "node:assert/strict";
import { test } from "node:test";

import { Atencion, SIN_SENAL, SOLO_TEXTO } from "../src/atencion.js";
import { Gateway } from "../src/gateway.js";
import { crearFiltro } from "../src/permitidos.js";
import { Sesiones } from "../src/sesiones.js";

function armar(respuestas, permitidos = "") {
  const peticiones = [];
  const fetchFn = async (_url, init) => {
    peticiones.push(JSON.parse(init.body));
    const r = respuestas.shift();
    if (r instanceof Error) throw r;
    return { ok: true, status: 200, json: async () => r };
  };
  const atencion = new Atencion({
    gateway: new Gateway("http://gw", { fetchFn }),
    sesiones: new Sesiones(null),
    permitido: crearFiltro(permitidos),
    log: {},
  });
  return { atencion, peticiones };
}

const contacto = "573118711678@s.whatsapp.net";

test("mantiene la sesión y envía canal y teléfono al gateway", async () => {
  const { atencion, peticiones } = armar([
    { sesion_id: "s1", mensajes: ["¡Hola!", "¿Autorizas?"], opciones: ["Sí, autorizo", "No"] },
    { sesion_id: "s1", mensajes: ["¿Cómo te llamas?"], opciones: [] },
  ]);
  const r1 = await atencion.responder({ contacto, telefono: "+573118711678", texto: "hola" });
  assert.equal(r1.length, 3);
  await atencion.responder({ contacto, telefono: "+573118711678", texto: "1" });
  assert.deepEqual(peticiones[0], { sesion_id: null, texto: "hola", canal: "whatsapp", telefono: "+573118711678" });
  assert.equal(peticiones[1].sesion_id, "s1");
  assert.equal(peticiones[1].texto, "Sí, autorizo");
});

test("ignora números que no están en la lista de permitidos", async () => {
  const { atencion, peticiones } = armar([], "573001112233");
  assert.deepEqual(await atencion.responder({ contacto, telefono: "+573118711678", texto: "hola" }), []);
  assert.equal(peticiones.length, 0);
});

test("mensajes sin texto y caídas del gateway tienen respuesta amable", async () => {
  const { atencion } = armar([new Error("caído")]);
  assert.deepEqual(await atencion.responder({ contacto, telefono: "", texto: "" }), [SOLO_TEXTO]);
  assert.deepEqual(await atencion.responder({ contacto, telefono: "", texto: "hola" }), [SIN_SENAL]);
});
