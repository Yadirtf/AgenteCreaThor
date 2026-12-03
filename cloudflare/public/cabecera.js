// Menú del sitio en pantallas pequeñas. Sin JavaScript el menú queda como una fila desplazable.
(() => {
  const cabecera = document.getElementById("cabecera");
  const boton = cabecera?.querySelector(".menu-boton");
  const menu = document.getElementById("menu-principal");
  if (!boton || !menu) return;

  cabecera.dataset.plegable = "";
  boton.hidden = false;
  const fijar = (abierto) => {
    boton.setAttribute("aria-expanded", String(abierto));
    cabecera.toggleAttribute("data-abierta", abierto);
  };

  boton.addEventListener("click", () => fijar(boton.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) fijar(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && cabecera.hasAttribute("data-abierta")) { fijar(false); boton.focus(); }
  });
  document.addEventListener("click", (e) => { if (!cabecera.contains(e.target)) fijar(false); });
  matchMedia("(min-width: 1061px)").addEventListener("change", (e) => { if (e.matches) fijar(false); });
})();
