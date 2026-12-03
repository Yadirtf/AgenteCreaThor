// Textos de las páginas por servicio según su categoría (lo que no cambia con el precio).

export interface Contenido {
  promesa: string;
  incluye: string[];
  preguntas: [string, string][];
}

const COMUNES: [string, string][] = [
  ["¿Cómo se calcula el precio?", "Un motor de reglas parte del precio base y suma ajustes según lo que necesitas (pagos en línea, número de usuarios, integraciones, urgencia). Cada ajuste se explica en tu cotización."],
  ["¿El código queda a mi nombre?", "Sí. Te entregamos el código fuente y la documentación del proyecto."],
  ["¿Cómo son las reuniones?", "Como te quede mejor: videollamada (Google Meet u otra), llamada, chat por WhatsApp o el medio que prefieras. Si estás en Villagarzón o Mocoa (Putumayo), también en persona. Tú eliges el día y la hora."],
  ["¿Qué pasa después de la entrega?", "Te acompañamos con soporte después del lanzamiento. El plan de soporte se define en la propuesta formal."],
];

const POR_CATEGORIA: Record<string, Contenido> = {
  apps: {
    promesa: "Una app nativa, rápida y segura, publicada en Play Store con tu marca.",
    incluye: ["Diseño de pantallas pensado para tus clientes", "Desarrollo nativo para Android", "Inicio de sesión y datos protegidos", "Publicación en Google Play Store", "Pruebas en dispositivos reales", "Código fuente y documentación"],
    preguntas: [["¿Funciona en iPhone?", "Este servicio es para Android. Si también necesitas iPhone, cuéntalo en la conversación y lo cotizamos aparte."], ...COMUNES],
  },
  software: {
    promesa: "Un sistema web hecho alrededor de cómo trabaja tu negocio, no al revés.",
    incluye: ["Levantamiento de tus procesos", "Sistema web accesible desde cualquier dispositivo", "Usuarios con permisos por rol", "Reportes de lo que importa", "Copias de seguridad y buenas prácticas de seguridad", "Código fuente y documentación"],
    preguntas: [["¿Sirve si hoy trabajo con Excel o en papel?", "Sí, es el caso más común. Partimos de cómo trabajas hoy y lo llevamos a un sistema ordenado."], ...COMUNES],
  },
};

export function contenidoDe(categoria: string): Contenido {
  return POR_CATEGORIA[categoria] ?? POR_CATEGORIA.software!;
}
