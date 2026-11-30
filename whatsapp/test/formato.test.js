import assert from "node:assert/strict";
import { test } from "node:test";

import { conOpciones, pausaEscritura, resolverOpcion, telefonoDe, textoDe } from "../src/formato.js";
import { crearFiltro } from "../src/permitidos.js";

test("extrae el teléfono del JID, también si llega como LID con alternativo", () => {
  assert.equal(telefonoDe("573118711678@s.whatsapp.net"), "+573118711678");
  assert.equal(telefonoDe("1234@lid", "573001112233@s.whatsapp.net"), "+573001112233");
  assert.equal(telefonoDe("573001112233:12@s.whatsapp.net"), "+573001112233");
  assert.equal(telefonoDe("1234@lid", undefined), "");
});

test("lee texto simple y extendido; otros tipos quedan vacíos", () => {
  assert.equal(textoDe({ message: { conversation: " hola " } }), "hola");
  assert.equal(textoDe({ message: { extendedTextMessage: { text: "link" } } }), "link");
  assert.equal(textoDe({ message: { imageMessage: {} } }), "");
});

test("las opciones se numeran y un número elige la opción", () => {
  const salida = conOpciones(["¿Autorizas?"], ["Sí, autorizo", "No"]);
  assert.equal(salida.length, 2);
  assert.match(salida[1], /1\. Sí, autorizo\n2\. No/);
  assert.equal(resolverOpcion("1", ["Sí, autorizo", "No"]), "Sí, autorizo");
  assert.equal(resolverOpcion("3", ["Sí, autorizo", "No"]), "3");
  assert.equal(resolverOpcion("150 usuarios", []), "150 usuarios");
});

test("sin opciones no agrega nada", () => {
  assert.deepEqual(conOpciones(["hola"], []), ["hola"]);
});

test("la pausa de escritura crece con el texto y tiene tope", () => {
  assert.ok(pausaEscritura("hola") < pausaEscritura("hola ".repeat(20)));
  assert.equal(pausaEscritura("x".repeat(1000)), 3500);
});

test("lista de permitidos compara solo dígitos; vacía permite a todos", () => {
  const filtro = crearFiltro("+57 311 871 1678, 573001112233");
  assert.ok(filtro("+573118711678"));
  assert.ok(filtro("573001112233@s.whatsapp.net"));
  assert.ok(!filtro("+573009999999"));
  assert.ok(crearFiltro("")("+1"));
});

test("acepta el formato c.us y no confunde un LID con un número", () => {
  assert.equal(telefonoDe("573001112233@c.us"), "+573001112233");
  assert.equal(telefonoDe("105089461141520@lid"), "");
});
