// Catálogo: los servicios que la asesora ofrece y cotiza.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { editorLista } from "./editor_lista.js";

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

export function crearCatalogo(contenedor) {
  const cuerpo = h("div", {}, h("div", { class: "esqueleto", style: { height: "240px" } }));
  let editor = null;
  montar(contenedor, h("div", { class: "seccion-panel" },
    h("header", { class: "seccion-cabecera" }, h("h1", {}, "Catálogo"), h("p", {}, "Lo que la asesora ofrece y cotiza. Los servicios apagados no se ofrecen ni tienen página.")),
    cuerpo,
  ));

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
