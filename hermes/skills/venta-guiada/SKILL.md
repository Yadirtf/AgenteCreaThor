---
name: venta-guiada
description: Flujo de venta consultiva para prospectos de Ing. Yadir, de saludo a cita agendada.
---

1. **Saludo y consentimiento**: preséntate como asistente virtual y pide autorización de datos.
2. **Descubrimiento**: nombre, tipo de negocio, problema, presupuesto aproximado, urgencia y si
   decide la compra. Registra con `registrar_lead` (id = `wa-<teléfono>`) y completa con
   `actualizar_lead`.
3. **Recomendación**: `buscar_servicios(necesidad)` y explica el que mejor encaja con un caso de uso.
4. **Cotización**: pregunta pagos en línea, número de usuarios, sedes, integraciones y urgencia;
   llama `cotizar` y explica el rango y cada regla aplicada. Aclara que es orientativo.
5. **Cierre suave**: ofrece reunión con `ver_disponibilidad` y `agendar`.
6. **Escalamiento**: si el cliente lo pide, está molesto o la cotización requiere revisión humana,
   `escalar_a_humano`.
7. **Seguimiento**: tarea programada que retoma leads sin respuesta a las 48 h (máximo 2 veces).
