// Textos de las páginas por servicio según su categoría (lo que no cambia con el precio).

export interface Contenido {
  /** Lo que la gente busca en Google para este tipo de servicio (va en el título y el H1). */
  tituloSeo: string;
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
    tituloSeo: "Desarrollo de apps Android",
    promesa: "Una app nativa, rápida y segura, publicada en Play Store con tu marca.",
    incluye: ["Diseño de pantallas pensado para tus clientes", "Desarrollo nativo para Android", "Inicio de sesión y datos protegidos", "Publicación en Google Play Store", "Pruebas en dispositivos reales", "Código fuente y documentación"],
    preguntas: [["¿Funciona en iPhone?", "Este servicio es para Android. Si también necesitas iPhone, cuéntalo en la conversación y lo cotizamos aparte."], ...COMUNES],
  },
  software: {
    tituloSeo: "Desarrollo de software a la medida",
    promesa: "Un sistema web hecho alrededor de cómo trabaja tu negocio, no al revés.",
    incluye: ["Levantamiento de tus procesos", "Sistema web accesible desde cualquier dispositivo", "Usuarios con permisos por rol", "Reportes de lo que importa", "Copias de seguridad y buenas prácticas de seguridad", "Código fuente y documentación"],
    preguntas: [["¿Sirve si hoy trabajo con Excel o en papel?", "Sí, es el caso más común. Partimos de cómo trabajas hoy y lo llevamos a un sistema ordenado."], ...COMUNES],
  },
};

export function contenidoDe(categoria: string): Contenido {
  return POR_CATEGORIA[categoria] ?? POR_CATEGORIA.software!;
}

// ---- English (pages under /en/services/<id>) ----

export interface ContenidoEn extends Contenido {
  nombre: string;
  descripcion: string;
}

const COMUNES_EN: [string, string][] = [
  ["How is the price calculated?", "A rules engine starts from the base price and adds adjustments for what you need (online payments, number of users, integrations, urgency). Every adjustment is explained in your quote."],
  ["Do I own the code?", "Yes. You receive the full source code and the project documentation."],
  ["Do you work with clients outside Colombia?", "Yes. We work remotely by video call, phone or WhatsApp, in Spanish or English. Prices are quoted in Colombian pesos (COP)."],
  ["What happens after delivery?", "We support you after launch. The support plan is defined in the formal proposal."],
];

const POR_CATEGORIA_EN: Record<string, ContenidoEn> = {
  apps: {
    nombre: "Android App Development",
    descripcion: "A native Android app published on Google Play under your brand.",
    tituloSeo: "Android app development in Colombia",
    promesa: "A fast, secure native app, published on Google Play with your brand.",
    incluye: ["Screen design built for your customers", "Native Android development", "Secure sign-in and data protection", "Publishing on Google Play", "Testing on real devices", "Source code and documentation"],
    preguntas: [["Does it work on iPhone?", "This service is for Android. If you also need iPhone, mention it in the chat and we will quote it separately."], ...COMUNES_EN],
  },
  software: {
    nombre: "Custom Software Development",
    descripcion: "A web system or software designed around a specific business process.",
    tituloSeo: "Custom software development in Colombia",
    promesa: "A web system built around the way your business works, not the other way around.",
    incluye: ["Mapping of your current processes", "Web system that works on any device", "Role-based user permissions", "Reports on what matters", "Backups and security best practices", "Source code and documentation"],
    preguntas: [["Does it help if I work with spreadsheets today?", "Yes, that is the most common case. We start from how you work today and turn it into an organized system."], ...COMUNES_EN],
  },
};

export function contenidoEnDe(categoria: string): ContenidoEn {
  return POR_CATEGORIA_EN[categoria] ?? POR_CATEGORIA_EN.software!;
}
