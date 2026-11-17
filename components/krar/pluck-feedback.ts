// Ripples and floating note names on pluck. Created as plain DOM nodes so a
// fast strum (dozens of plucks a second) never re-renders React; each node
// removes itself when its CSS animation ends.

const MAX_NODES = 48;

function trim(container: HTMLElement) {
  while (container.childElementCount > MAX_NODES) container.firstElementChild?.remove();
}

function add(container: HTMLElement, el: HTMLElement) {
  container.appendChild(el);
  el.addEventListener("animationend", () => el.remove(), { once: true });
  // Fallback in case animations are disabled.
  window.setTimeout(() => el.remove(), 1600);
  trim(container);
}

export function spawnRipple(container: HTMLElement, x: number, y: number) {
  const el = document.createElement("span");
  el.className = "krar-ripple";
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  add(container, el);
}

export function spawnNote(container: HTMLElement, x: number, y: number, text: string, tonic: boolean) {
  const el = document.createElement("span");
  el.className = tonic ? "krar-note krar-note-tonic" : "krar-note";
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  add(container, el);
}
