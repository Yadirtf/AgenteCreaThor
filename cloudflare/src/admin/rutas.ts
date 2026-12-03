// Todas las rutas del panel de administración.
import type { Rutas } from "../http/rutas";
import { entrar, estado, salir } from "./acceso";
import { rutasAgenda } from "./api_agenda";
import { rutasCatalogo } from "./api_catalogo";
import { rutasExportar } from "./api_exportar";
import { rutasClientes } from "./api_clientes";
import { rutasConversacion } from "./api_conversacion";
import { rutasMetricas } from "./api_metricas";
import { rutasPortafolio } from "./api_portafolio";
import { rutasPostventa } from "./api_postventa";
import { rutasPropuestas } from "./api_propuestas";
import { rutasProyectos } from "./api_proyectos";
import { rutasReglas } from "./api_reglas";
import { rutasSalud } from "./api_salud";

export function rutasAdmin(r: Rutas): Rutas {
  r.agregar("GET", "/api/admin/estado", estado).agregar("POST", "/api/admin/entrar", entrar).agregar("POST", "/api/admin/salir", salir);
  const modulos = [rutasClientes, rutasConversacion, rutasAgenda, rutasMetricas, rutasCatalogo, rutasReglas, rutasPortafolio, rutasPropuestas, rutasProyectos, rutasExportar, rutasSalud, rutasPostventa];
  return modulos.reduce((rutas, agregar) => agregar(rutas), r);
}
