// maintenance-gate.js

(() => {
  const MAINTENANCE_MODE = true; // MASTER SWITCH
  const MAINTENANCE_PAGE = "/maintenance.html";

  // ADD — Allow individual HTML pages to bypass maintenance mode
  const currentScript = document.currentScript;
  const PAGE_MAINTENANCE_DISABLED =
    currentScript?.dataset?.maintenance === "off";

  if (PAGE_MAINTENANCE_DISABLED) return;

  if (!MAINTENANCE_MODE) return;

  // Prevent redirect loop
  if (window.location.pathname.endsWith("/maintenance.html")) {
    return;
  }

  window.location.replace(MAINTENANCE_PAGE);
})();