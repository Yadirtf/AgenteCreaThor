// Textos de las páginas para buscadores: «¿Qué necesito?» y las páginas por ciudad.
// Están escritos con las palabras que usa la gente cuando no conoce el nombre técnico
// («un programa para llevar el inventario», «una aplicación para el celular»).
// Cada ciudad tiene su propio texto: Google castiga las páginas copiadas con otro nombre.

export interface Necesidad {
  /** Cómo lo diría alguien que no es del gremio. */
  frase: string;
  /** El nombre con el que se conoce en el mundo del software. */
  nombre: string;
  explicacion: string;
  /** Servicio del catálogo que lo resuelve. */
  servicio: "app-android" | "desarrollo-medida";
}

export const NECESIDADES: Necesidad[] = [
  {
    frase: "Quiero una aplicación para el celular de mis clientes",
    nombre: "App móvil Android",
    explicacion: "Una aplicación que tus clientes descargan de Play Store para pedir, reservar, pagar o enterarse de tus novedades.",
    servicio: "app-android",
  },
  {
    frase: "Necesito un programa para llevar el inventario",
    nombre: "Sistema de inventario",
    explicacion: "Sabes qué tienes, qué se vendió y qué hay que pedir, sin contar a mano ni perder mercancía.",
    servicio: "desarrollo-medida",
  },
  {
    frase: "Quiero controlar las ventas y la caja del negocio",
    nombre: "Sistema de ventas (punto de venta)",
    explicacion: "Registras cada venta, cuadras la caja al final del día y ves cuánto ganaste por semana o por mes.",
    servicio: "desarrollo-medida",
  },
  {
    frase: "Todo lo llevo en Excel o en un cuaderno y ya no me alcanza",
    nombre: "Sistematización de procesos",
    explicacion: "Pasamos tus hojas de cálculo y cuadernos a un sistema ordenado, con copias de seguridad y acceso desde cualquier lugar.",
    servicio: "desarrollo-medida",
  },
  {
    frase: "Quiero que mis clientes pidan domicilios desde el celular",
    nombre: "App de pedidos y domicilios",
    explicacion: "Tus clientes ven el menú o catálogo, hacen el pedido y tú lo recibes organizado, sin depender de mensajes sueltos.",
    servicio: "app-android",
  },
  {
    frase: "Necesito una lista de mis clientes y saber a quién llamar",
    nombre: "CRM (gestión de clientes)",
    explicacion: "Guardas los datos de cada cliente, lo que te compró y cuándo volver a contactarlo.",
    servicio: "desarrollo-medida",
  },
  {
    frase: "Quiero que la gente aparte citas o turnos sin llamarme",
    nombre: "Sistema de agendamiento y reservas",
    explicacion: "Tus clientes eligen día y hora disponibles y tú ves la agenda del día sin cruces.",
    servicio: "desarrollo-medida",
  },
  {
    frase: "Quiero ver cómo va el negocio en números",
    nombre: "Reportes y tableros de control",
    explicacion: "Gráficas y reportes de ventas, gastos y clientes para tomar decisiones con datos, no a ojo.",
    servicio: "desarrollo-medida",
  },
  {
    frase: "Necesito que mis empleados registren su trabajo desde el celular",
    nombre: "App para equipos de trabajo en campo",
    explicacion: "Tu equipo registra visitas, entregas o tareas desde el teléfono, incluso con fotos, y tú lo ves al instante.",
    servicio: "app-android",
  },
  {
    frase: "Busco un programador o ingeniero de sistemas para hacer un software",
    nombre: "Desarrollo de software a la medida",
    explicacion: "Hablas directamente con el ingeniero que lo construye. Recibes el código fuente y la documentación.",
    servicio: "desarrollo-medida",
  },
];

/** Sinónimos que la gente escribe en el buscador; se muestran como texto normal en la página. */
export const COMO_LO_BUSCAN = [
  "hacer una aplicación",
  "crear una app para mi negocio",
  "mandar a hacer un programa",
  "programa para negocio",
  "software para empresas",
  "programa de inventario",
  "programa de ventas",
  "sistema para tienda",
  "sistema para restaurante",
  "sistema para ferretería",
  "sistema para droguería",
  "app de domicilios",
  "programador en Putumayo",
  "ingeniero de sistemas",
  "desarrollador de apps",
  "empresa de software",
];

export const PREGUNTAS_NECESIDAD: [string, string][] = [
  ["¿Qué es mejor: una app o un sistema web?", "Si tus clientes van a usarlo desde el celular todos los días, una app Android. Si lo usa tu equipo para trabajar (inventario, ventas, reportes), un sistema web que abre en el computador y en el celular. Si no estás seguro, la asesora te recomienda según tu caso."],
  ["¿Cuánto cuesta hacer una aplicación en Colombia?", "Una app Android con CreaThor parte de $4.000.000 COP y un sistema a la medida de $5.000.000 COP. El precio final depende de lo que necesites y se explica punto por punto en el cotizador."],
  ["¿Necesito saber de tecnología para pedirlo?", "No. Nos cuentas cómo trabajas hoy y qué te gustaría resolver, con tus palabras. Nosotros lo traducimos a software."],
  ["¿Hacen páginas web?", "Hacemos sistemas web a la medida: programas que se usan desde el navegador para manejar tu negocio. Si buscas solo una página informativa, cuéntanos y te orientamos."],
];

export interface Ciudad {
  id: string;
  nombre: string;
  /** «en Mocoa», «en el Putumayo». */
  en: string;
  titulo: string;
  descripcion: string;
  h1: string;
  parrafos: string[];
  /** Tipos de negocio que más nos piden ahí. */
  negocios: string[];
  presencial: boolean;
}

export const CIUDADES: Ciudad[] = [
  {
    id: "mocoa",
    nombre: "Mocoa",
    en: "en Mocoa",
    titulo: "Desarrollo de software y apps en Mocoa, Putumayo · CreaThor",
    descripcion: "Programas, sistemas y aplicaciones Android para negocios de Mocoa. Ingeniero local, reuniones en persona y precio explicado punto por punto. Cotiza en minutos.",
    h1: "Desarrollo de software y aplicaciones en Mocoa",
    parrafos: [
      "Si tienes un negocio en Mocoa y buscas quién te haga una aplicación, un programa de inventario o un sistema para organizar tus ventas, en CreaThor lo construimos contigo, a la medida de cómo trabajas.",
      "Somos ingeniería de software del Putumayo: no tienes que contratar a una empresa de Bogotá ni explicar tu negocio por correo. Nos reunimos en persona en Mocoa, o por videollamada y WhatsApp si te queda mejor.",
      "Atendemos comercios, oficinas, entidades y emprendimientos de la capital del Putumayo que quieren dejar el cuaderno y el Excel, recibir pedidos desde el celular o tener sus números claros.",
    ],
    negocios: ["comercios y tiendas", "restaurantes y domicilios", "ferreterías y depósitos", "droguerías", "oficinas y consultorios", "entidades y fundaciones"],
    presencial: true,
  },
  {
    id: "villagarzon",
    nombre: "Villagarzón",
    en: "en Villagarzón",
    titulo: "Desarrollo de software y apps en Villagarzón, Putumayo · CreaThor",
    descripcion: "Ingeniero de software en Villagarzón: apps Android, programas de inventario y sistemas para tu negocio. Reunión en persona y cotización en minutos.",
    h1: "Software y aplicaciones para negocios de Villagarzón",
    parrafos: [
      "CreaThor nace en el Putumayo. Si estás en Villagarzón y necesitas una aplicación para tu negocio, un programa para controlar inventario y ventas o un sistema para organizar a tu equipo, te atendemos en persona.",
      "Trabajamos con el mismo cuidado que una empresa de ciudad grande: seguridad de tus datos, código de tu propiedad y un precio que se explica punto por punto antes de empezar.",
      "Es ideal para comercios, fincas y productores, transportadores y emprendimientos que quieren crecer sin perder el control de su información.",
    ],
    negocios: ["comercios y graneros", "fincas, ganadería y productores", "transporte y encomiendas", "restaurantes", "talleres", "emprendimientos"],
    presencial: true,
  },
  {
    id: "putumayo",
    nombre: "Putumayo",
    en: "en el Putumayo",
    titulo: "Empresa de desarrollo de software en el Putumayo · CreaThor",
    descripcion: "Apps Android, programas y sistemas a la medida para negocios del Putumayo: Mocoa, Villagarzón, Puerto Asís, Orito, Sibundoy y todo el departamento.",
    h1: "Empresa de desarrollo de software en el Putumayo",
    parrafos: [
      "CreaThor es ingeniería de software hecha en el Putumayo. Construimos aplicaciones Android y sistemas a la medida para negocios de todo el departamento: Mocoa, Villagarzón, Puerto Asís, Orito, Puerto Caicedo, Sibundoy, Valle del Guamuez y más.",
      "Si estás en Mocoa o Villagarzón podemos reunirnos en persona. En el resto del Putumayo trabajamos por videollamada, llamada o WhatsApp, con el mismo acompañamiento.",
      "Nuestro objetivo es que los negocios de la región tengan la misma tecnología que los de las grandes ciudades, a un precio claro y con soporte cercano.",
    ],
    negocios: ["comercio", "agro y ganadería", "turismo", "transporte", "salud", "educación"],
    presencial: false,
  },
];
