// Catálogo: los servicios que la asesora ofrece y cotiza.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { editorLista } from "./editor_lista.js";
import { crearReglas } from "./reglas.js";

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre", tipo: "texto", max: 80 },
  { clave: "id", etiqueta: "Identificador", tipo: "texto", max: 40, ayuda: "Va en la dirección /servicios/… (minúsculas y guiones)." },
  { clave: "precio_base_cop", etiqueta: "Precio base (COP)", tipo: "pesos", ayuda: "El motor de reglas suma los ajustes sobre este valor." },
  { clave: "semanas_estimadas", etiqueta: "Semanas estimadas", tipo: "entero" },
  { clave: "descripcion", etiqueta: "Descripción", tipo: "area", ancho: "completo", max: 400 },
  { clave: "casos_de_uso", etiqueta: "Palabras clave", tipo: "etiquetas", ancho: "completo", ayuda: "Con estas palabras la asesora reconoce cuándo recomendarlo." },
  { clave: "categoria", etiqueta: "Categoría", tipo: "texto", max: 40, ayuda: "«apps» o «software»: define qué incluye su página." },
];

const aIdentificador = (texto) => texto.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

const PESTANAS = [
  ["servicios", "Servicios", "Lo que la asesora ofrece y cotiza. Los servicios apagados no se ofrecen ni tienen página."],
  ["reglas", "Reglas de precio", "Cómo se calcula cada cotización sobre el precio base. Prueba tus cambios antes de guardarlos."],
];

export function crearCatalogo(contenedor, sub) {
  const [clave, , texto] = PESTANAS.find(([c]) => c === sub) ?? PESTANAS[0];
  const cuerpo = h("div", {}, h("div", { class: "esqueleto", style: { height: "240px" } }));
  montar(contenedor, h("div", { class: "seccion-panel" },
    h("header", { class: "seccion-cabecera con-control" },
      h("div", {}, h("h1", {}, "Catálogo"), h("p", {}, texto)),
      h("nav", { class: "segmentos", "aria-label": "Catálogo" }, PESTANAS.map(([c, nombre]) =>
        h("a", { href: c === "servicios" ? "#/catalogo" : `#/catalogo/${c}`, "aria-current": c === clave ? "page" : "false" }, nombre))),
    ),
    cuerpo,
  ));
  return clave === "reglas" ? crearReglas(cuerpo) : crearServicios(cuerpo);
}

function crearServicios(cuerpo) {
  let editor = null;

  api.servicios().then(({ servicios }) => {
    editor = editorLista(cuerpo, {
      items: servicios,
      campos: CAMPOS,
      titulo: (s) => s.nombre,
      interruptor: { clave: "activo", etiqueta: "Se ofrece" },
      textoAgregar: "Agregar servicio",
      nuevo: () => ({ id: "", nombre: "", descripcion: "", categoria: "software", precio_base_cop: 0, semanas_estimadas: 4, casos_de_uso: [], activo: false }),
      guardar: async (lista) => (await api.guardarServicios(lista.map((s) => ({ ...s, id: s.id || aIdentificador(s.nombre) })))).servicios,
    });
  }).catch((e) => avisar(e.message, { error: true }));

  return { destruir: () => editor?.destruir() };
}
