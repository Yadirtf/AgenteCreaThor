// Motor de inferencia con encadenamiento hacia adelante (ciclo reconocer-resolver-actuar).
//
// 1. Reconocer: conjunto conflicto = reglas aplicables que aún no se dispararon (refracción).
// 2. Resolver: mayor prioridad; a igual prioridad, el orden en la base de conocimiento.
// 3. Actuar: ejecuta sus acciones; los hechos nuevos pueden activar otras reglas.
import { describirAccion, ejecutar } from "./acciones";
import { describirCondicion, seCumple } from "./condiciones";
import { CicloInfinito, type Hechos, type PasoInferencia, type Regla, type ResultadoInferencia } from "./tipos";

const MAX_CICLOS = 1000;

export class MotorInferencia {
  constructor(
    readonly reglas: readonly Regla[],
    private readonly maxCiclos = MAX_CICLOS,
  ) {}

  inferir(iniciales: Hechos): ResultadoInferencia {
    const memoria: Hechos = { ...iniciales };
    const disparadas = new Set<string>();
    const traza: PasoInferencia[] = [];

    for (let ciclo = 1; ciclo <= this.maxCiclos; ciclo++) {
      const candidatas = this.reglas.filter(
        (r) => !disparadas.has(r.id) && r.si.every((c) => seCumple(c, memoria)),
      );
      const regla = seleccionar(candidatas);
      if (!regla) {
        return { hechos: memoria, traza, reglasAplicadas: traza.map((p) => `${p.reglaId}: ${p.explicacion}`) };
      }
      for (const accion of regla.entonces) ejecutar(accion, memoria);
      disparadas.add(regla.id);
      traza.push({
        ciclo,
        reglaId: regla.id,
        explicacion: regla.explicacion,
        condiciones: regla.si.map(describirCondicion),
        acciones: regla.entonces.map(describirAccion),
      });
    }
    throw new CicloInfinito(`Se superaron ${this.maxCiclos} ciclos de inferencia`);
  }
}

/** Primer máximo por prioridad: determinista, respeta el orden del YAML en los empates. */
function seleccionar(candidatas: Regla[]): Regla | undefined {
  let mejor: Regla | undefined;
  for (const r of candidatas) if (!mejor || r.prioridad > mejor.prioridad) mejor = r;
  return mejor;
}
