const $ = (q, scope = document) => scope.querySelector(q);
const all = (q, scope = document) => [...scope.querySelectorAll(q)];
const site = window.haraSite;
const icons = {
  pause: '<path stroke-width="4.5" d="M8 6v12M16 6v12"/>',
  music:
    '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="18" cy="15.5" rx="3" ry="2.5"/>',
  spark:
    '<path d="M10 3q0 9 8 9-8 0-8 9 0-9-8-9 8 0 8-9Zm9-2v6m-3-3h6m-3 13v4m-2-2h4"/>',
  send: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  reset: '<path d="M4 12h16M12 4v16"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M9 9v1m6-1v1m-6 4q3 4 6 0"/>',
  home: '<path d="M3 10 12 3l9 7v9q0 2-2 2h-5v-7h-4v7H5q-2 0-2-2Z"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  playBox:
    '<rect x="2.5" y="4" width="19" height="16" rx="4"/><path d="m10 9 5 3-5 3Z" fill="currentColor"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.5"/><path d="m5 20 9-9 7 7"/>',
  rain: '<path d="M5 15c-5-2-3-9 2-9 3-6 12-3 11 2 5 0 6 6 1 7M9 13l-2 4m7-4-4 8m7-4-2 4"/>',
  moon: '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  badge:
    '<path d="m7 14-2 7 5-2 2 3 2-3 5 2-2-7"/><circle cx="12" cy="9" r="7" fill="var(--sky)"/><path d="m12 6 1 2 2 .3-1.5 1.5.3 2.2-1.8-1-1.8 1 .3-2.2L9 8.3l2-.3Z" stroke="none" fill="currentColor"/>',
  drops:
    '<path fill="currentColor" stroke="none" d="M8 2C7 6 1 11 1 15a7 7 0 0 0 14 0C15 11 9 6 8 2Zm10 1c0 2-3.5 5-3.5 7a3.5 3.5 0 0 0 7 0C21.5 8 18 5 18 3Z"/><path d="M5 15q0 2 2 3" stroke="#d7f2ff"/>',
  hash: '<path d="M10 3 6 21M18 3l-4 18M3 9h18M2 15h18"/>',
  bili: '<path d="m7 2 4 4m6-4-4 4" stroke-width="2.2"/><rect x="2" y="6" width="20" height="15" rx="4" stroke-width="2.5"/><path d="M8 12v3m8-3v3" stroke-width="2.6"/>',
  live: '<path d="M5 4a11 11 0 0 0 0 16m14 0a11 11 0 0 0 0-16M8 7a7 7 0 0 0 0 10m8 0a7 7 0 0 0 0-10"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/>',
  external: '<path d="M5 19 19 5H7m12 0v12"/>',
  play: '<path d="M5 5Q5 2 8 4l12 7q2 1 0 2L8 20q-3 2-3-1Z" fill="currentColor" stroke="none"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m5 11 7-7 7 7m-7-7v16"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  expand:
    '<path d="M8 3H5q-2 0-2 2v3m13-5h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
};
for (const i of all("[data-i]")) {
  i.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    icons[i.dataset.i] +
    "</svg>";
}
for (const a of all("[data-link]")) a.href = site[a.dataset.link];
function el(tag, text, css) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (css) node.className = css;
  return node;
}
const root = document.documentElement;
const theme = $(".theme");
function updateTheme(value) {
  root.dataset.theme = value;
  theme.title = value === "light" ? "切换至深色" : "切换至浅色";
  theme.setAttribute("aria-label", theme.title);
}
updateTheme(root.dataset.theme);
theme.onclick = () => {
  updateTheme(root.dataset.theme === "dark" ? "light" : "dark");
  try {
    localStorage.setItem("hara-theme", root.dataset.theme);
  } catch {}
};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
  try {
    if (!localStorage.getItem("hara-theme"))
      updateTheme(e.matches ? "dark" : "light");
  } catch {}
});
document.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  const glass = e.target.closest(".glass");
  if (!glass) return;
  const rect = glass.getBoundingClientRect();
  glass.style.setProperty("--x", e.clientX - rect.x + "px");
  glass.style.setProperty("--y", e.clientY - rect.y + "px");
});
