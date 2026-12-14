/* RETRO HEADINGS: hovering a heading spreads its stacked layers a little; leaving lets them settle
   back. The easing itself lives in css/retro.css (a slow transition on --d), so going in and
   coming out are equally smooth. Some headings sit under other layers (the Works title sits behind
   the deck), so the cursor is tested against each heading's box rather than relying on :hover.
   Mouse only; touch screens and reduced motion keep the headings at rest. */
(() => {
  const els = [...document.querySelectorAll(".retro")];
  if (!els.length || rm || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let mx = -1e4,
    my = -1e4,
    raf = 0;
  const check = () => {
    raf = 0;
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      const over = r.width > 0 && mx >= r.left - 6 && mx <= r.right + 6 && my >= r.top - 6 && my <= r.bottom + 6;
      el.classList.toggle("lift", over && getComputedStyle(el).visibility !== "hidden");
    });
  };
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(check);
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => {
    mx = my = -1e4;
    check();
  });
  // the Playground board scrolls under a still cursor: test again as it moves
  document.getElementById("pgScroll")?.addEventListener("scroll", () => raf || (raf = requestAnimationFrame(check)), {
    passive: true,
  });
})();
