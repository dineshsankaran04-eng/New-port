/* nav: section links, the phone menu, and the toast for sections that are not built yet */
const toastEl = $("#toast");
let tt;
function toast(m) {
  toastEl.textContent = m;
  toastEl.classList.add("show");
  clearTimeout(tt);
  tt = setTimeout(() => toastEl.classList.remove("show"), 2400);
}
const mnav = $("#mnav"),
  mb = $("#menuBtn");
const closeMenu = () => {
  mnav.hidden = true;
  mb.setAttribute("aria-expanded", "false");
};
mb.addEventListener("click", () => {
  mnav.hidden = false;
  mb.setAttribute("aria-expanded", "true");
  $("#menuClose").focus();
});
$("#menuClose").addEventListener("click", closeMenu);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !mnav.hidden) closeMenu();
});
$$("[data-go]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    closeMenu();
    const go = a.dataset.go;
    // About lives on the Playground board, further down: go there and land on it
    if (go === "about") Works.navTo(4, "about");
    else Works.navTo({ top: 0, works: 3, playground: 4 }[go]);
  }),
);

$$("[data-soon]").forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    closeMenu();
    toast(
      `${a.dataset.soon} is still being drawn. It arrives in the next build.`,
    );
  }),
);
