// Lista de números que pueden hablar con el asistente (para pruebas con número secundario).
// Vacía = todos. Se comparan solo los dígitos, así «+57 311 871 1678» = «573118711678».

const digitos = (texto) => String(texto || "").replace(/\D/g, "");

export function crearFiltro(lista) {
  const numeros = new Set(
    String(lista || "").split(",").map(digitos).filter((n) => n.length >= 7),
  );
  return (telefono) => numeros.size === 0 || numeros.has(digitos(telefono));
}
