// Portafolio: casos de éxito que aparecen en el sitio cuando se publican.
import { api } from "./api.js";
import { avisar } from "./avisos.js";
import { h, montar } from "./dom.js";
import { editorLista } from "./editor_lista.js";

const CAMPOS = [
  { clave: "titulo", etiqueta: "Título", tipo: "texto", max: 90 },
  { clave: "sector", etiqueta: "Sector", tipo: "texto", max: 60, ayuda: "Por ejemplo: restaurante, hotel, ferretería." },
  { clave: "problema", etiqueta: "El reto", tipo: "area", ancho: "completo" },
  { clave: "solucion", etiqueta: "Lo que hicimos", tipo: "area", ancho: "completo" },
  { clave: "resultado", etiqueta: "Resultado", tipo: "area", ancho: "completo", max: 300, ayuda: "Mejor si es concreto: «redujo a la mitad el tiempo de facturación»." },
  { clave: "enlace", etiqueta: "Enlace (opcional)", tipo: "texto", max: 300, ayuda: "Debe empezar por https://" },
];

export function crearPortafolio(contenedor) {
  const cuerpo = h("div", {}, h("div", { class: "esqueleto", style: { height: "240px" } }));
  let editor = null;
  montar(contenedor, h("div", { class: "seccion-panel" },
    h("header", { class: "seccion-cabecera" },
      h("h1", {}, "Portafolio"),
      h("p", {}, "Los casos publicados aparecen en la portada y en ", h("a", { href: "/portafolio", target: "_blank", rel: "noopener" }, "/portafolio"), ". Sin casos publicados, la sección no se muestra."),
    ),
    cuerpo,
  ));

  api.portafolio().then(({ casos }) => {
    editor = editorLista(cuerpo, {
      items: casos,
      campos: CAMPOS,
      titulo: (c) => c.titulo,
      interruptor: { clave: "publicado", etiqueta: "Publicado" },
      textoAgregar: "Agregar caso",
      nuevo: () => ({ id: "", titulo: "", sector: "", problema: "", solucion: "", resultado: "", enlace: "", publicado: false }),
      guardar: async (lista) => (await api.guardarPortafolio(lista)).casos,
    });
  }).catch((e) => avisar(e.message, { error: true }));

  return { destruir: () => editor?.destruir() };
}
