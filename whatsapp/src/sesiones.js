// Recuerda la sesión del gateway y las últimas opciones de cada contacto (sobrevive reinicios).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export class Sesiones {
  constructor(carpeta) {
    this.ruta = carpeta ? join(carpeta, "sesiones.json") : null;
    this.datos = {};
    if (this.ruta) {
      mkdirSync(carpeta, { recursive: true });
      try { this.datos = JSON.parse(readFileSync(this.ruta, "utf8")); } catch { this.datos = {}; }
    }
  }

  obtener(contacto) {
    return this.datos[contacto] || { sesionId: null, opciones: [] };
  }

  guardar(contacto, sesionId, opciones) {
    this.datos[contacto] = { sesionId, opciones: opciones || [] };
    if (this.ruta) writeFileSync(this.ruta, JSON.stringify(this.datos));
  }
}
