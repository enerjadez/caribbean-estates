import { closeMoreSheet, openMoreSheet } from "./motion.js?v=1";

const EXTRA = new Set(["games", "quests", "wall"]);

const more = document.querySelector("#nav-more");
const sheet = document.querySelector("#more-sheet");

function setOpen(open) {
  if (!more || !sheet) return;
  more.setAttribute("aria-expanded", open ? "true" : "false");
  more.classList.toggle("is-open", open);
  if (open) openMoreSheet(sheet);
  else closeMoreSheet(sheet);
}

export function closeMore() {
  if (!sheet || (sheet.hidden && more?.getAttribute("aria-expanded") !== "true")) return;
  setOpen(false);
}

export function syncDock(current) {
  closeMore();
  if (!more) return;
  const inside = EXTRA.has(current);
  more.classList.toggle("on", inside);
  more.setAttribute("aria-current", inside ? "page" : "false");
  if (sheet) {
    sheet.querySelectorAll("[data-tab]").forEach((button) => {
      const on = button.dataset.tab === current;
      button.classList.toggle("on", on);
      button.setAttribute("aria-current", on ? "page" : "false");
    });
  }
}

export function installDock() {
  if (!more || !sheet) return;
  more.addEventListener("click", () => setOpen(sheet.hidden));
  document.addEventListener("pointerdown", (event) => {
    if (sheet.hidden) return;
    if (sheet.contains(event.target) || more.contains(event.target)) return;
    closeMore();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || sheet.hidden) return;
    closeMore();
    more.focus();
  });
  window.matchMedia("(min-width: 801px)").addEventListener("change", (event) => {
    if (event.matches) closeMore();
  });
}
