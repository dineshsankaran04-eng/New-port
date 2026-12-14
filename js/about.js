/* ABOUT: the ticket.
   - The outlines: both pieces are cut to exact paths drawn for their real size (and redrawn when
     it changes): rounded outer corners, the half-round bites where they meet, the perforation holes
     along the stub's joining edge, and a printed rule inside each piece that follows the same cut.
   - The window: the photo panel shows the section's backdrop picture, sharp and lined up with it.
     The picture is sized so the whole head (HEAD) fits the panel with air around it, and slid so
     the head sits in the panel's centre; around the ticket it carries on, lightly blurred, and a
     softer copy fills any space it does not reach. Recalculated whenever the size changes.
   - The paper: with a mouse over it, a faint sheen follows the cursor across the ticket.
   - The stub: click it (or Enter / Space) and it tears away along the perforation: both edges turn
     ragged, the stub peels from its first corner, swings, then drops and turns out of sight.
     Or take hold of it and pull: it peels as you pull, tears once pulled far enough, and springs
     back if let go early. Once torn, the ticket fires a "ticket:torn" event for whatever comes next.
     Ticket.restore() puts the stub back. */
(() => {
  const tk = document.getElementById("ticket"),
    stub = document.getElementById("tkStub");
  if (!tk || !stub) return;
  const main = tk.querySelector(".tk-main");
  const EASE = "cubic-bezier(.22,1,.36,1)";
  const R = 16, // outer corner radius
    BITE = 13, // the half-round bites at the perforation
    HOLE = 3.6, // perforation hole radius
    STEP = 13, // hole spacing
    INSET = 11; // the printed rule, inside the cut
  let state = "whole"; // whole | tearing | torn
  const upright = () => getComputedStyle(tk).flexDirection === "column"; // stub along the bottom

  /* ---------- outlines ---------- */
  // a seeded wobble, so a torn edge is ragged but the same every time it is drawn
  const rag = (seed) => {
    let s = seed;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  };
  const r2 = (n) => Math.round(n * 100) / 100;

  // one straight edge from a to b, plain, holed (perforation) or torn; walking clockwise,
  // the inside of the shape is to the right of the direction of travel
  function edge(a, b, kind, seed) {
    if (!kind) return `L${r2(b[0])},${r2(b[1])}`;
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy),
      ux = dx / len,
      uy = dy / len,
      nx = -uy,
      ny = ux; // inward
    const at = (t, k = 0) => [a[0] + ux * t + nx * k, a[1] + uy * t + ny * k];
    let d = "";
    if (kind === "holes") {
      const n = Math.max(1, Math.floor((len - 10) / STEP)),
        gap = len / n;
      for (let i = 0; i < n; i++) {
        const c = gap * (i + 0.5),
          p1 = at(c - HOLE),
          p2 = at(c + HOLE);
        d += `L${r2(p1[0])},${r2(p1[1])}A${HOLE},${HOLE} 0 0 0 ${r2(p2[0])},${r2(p2[1])}`;
      }
      return d + `L${r2(b[0])},${r2(b[1])}`;
    }
    // torn: small uneven steps, biting in up to a few pixels, wider where the holes were
    const rnd = rag(seed),
      n = Math.max(6, Math.round(len / 5));
    for (let i = 1; i < n; i++) {
      const t = (len * i) / n,
        k = 0.6 + rnd() * 3.2 + (Math.abs(((t % STEP) - STEP / 2) / (STEP / 2)) < 0.35 ? 1.8 : 0);
      const p = at(t, k);
      d += `L${r2(p[0])},${r2(p[1])}`;
    }
    return d + `L${r2(b[0])},${r2(b[1])}`;
  }

  /* the outline of a w×h piece. c: corner kinds, clockwise from top-left ("r" rounded, "b" bitten);
     e: edge kinds, clockwise from the top (null, "holes" or "torn"). i: inset, for the printed rule. */
  function outline(w, h, c, e = [], i = 0, seed = 7) {
    const x0 = i,
      y0 = i,
      x1 = w - i,
      y1 = h - i;
    // how far each corner reaches along its two edges, and its arc
    const rr = Math.max(2, R - i),
      bb = BITE + i;
    const reach = (k) => (k === "r" ? rr : i ? Math.sqrt(bb * bb - i * i) : bb);
    const [tl, tr, br, bl] = c.map(reach);
    const arc = (k, x, y) => (k === "r" ? `A${rr},${rr} 0 0 1 ${r2(x)},${r2(y)}` : `A${bb},${bb} 0 0 0 ${r2(x)},${r2(y)}`);
    let d = `M${r2(x0 + tl)},${y0}`;
    d += edge([x0 + tl, y0], [x1 - tr, y0], i ? null : e[0], seed);
    d += arc(c[1], x1, y0 + tr);
    d += edge([x1, y0 + tr], [x1, y1 - br], i ? null : e[1], seed + 1);
    d += arc(c[2], x1 - br, y1);
    d += edge([x1 - br, y1], [x0 + bl, y1], i ? null : e[2], seed + 2);
    d += arc(c[3], x0, y1 - bl);
    d += edge([x0, y1 - bl], [x0, y0 + tl], i ? null : e[3], seed + 3);
    d += arc(c[0], x0 + tl, y0);
    return d + "Z";
  }

  // just the torn side of an outline, as an open line, for the pale fibres along it
  function fray(w, h, c, side, seed) {
    const reach = (k) => (k === "r" ? R : BITE);
    const [tl, tr, br, bl] = c.map(reach);
    const ends = [
      [[tl, 0], [w - tr, 0]],
      [[w, tr], [w, h - br]],
      [[w - br, h], [bl, h]],
      [[0, h - bl], [0, tl]],
    ][side];
    return `M${r2(ends[0][0])},${r2(ends[0][1])}` + edge(ends[0], ends[1], "torn", seed + side);
  }

  // each piece gets its printed rule as an SVG laid over it
  const rules = [main, stub].map((el) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tk-rule");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<path/><path class="tk-fray"/>';
    el.prepend(svg);
    return svg;
  });

  function draw() {
    const up = upright(),
      torn = state !== "whole";
    const pieces = [
      // the ticket: rounded on its far side, bitten where it meets the stub
      [main, up ? ["r", "r", "b", "b"] : ["r", "b", "b", "r"], up ? [null, null, torn && "torn", null] : [null, torn && "torn", null, null], 11],
      // the stub: bitten on the joining side, rounded on the far side, holes along the join
      [stub, up ? ["b", "b", "r", "r"] : ["b", "r", "r", "b"], up ? [torn ? "torn" : "holes", null, null, null] : [null, null, null, torn ? "torn" : "holes"], 29],
    ];
    pieces.forEach(([el, c, e, seed], k) => {
      const w = el.offsetWidth,
        h = el.offsetHeight;
      if (!w || !h) return;
      el.style.clipPath = `path("${outline(w, h, c, e, 0, seed)}")`;
      el.style.borderRadius = "0";
      const svg = rules[k];
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.firstChild.setAttribute("d", outline(w, h, c, [], INSET));
      // once torn, a pale line along the ragged edge (the same wobble as the cut)
      const side = e.findIndex((k) => k === "torn");
      svg.lastChild.setAttribute("d", side < 0 ? "" : fray(w, h, c, side, seed));
    });
  }
  new ResizeObserver(draw).observe(tk);
  draw();

  /* ---------- the window: the photo panel lined up with the backdrop ---------- */
  const section = document.getElementById("about"),
    scene = section.querySelector(".ab-scene"),
    photo = tk.querySelector(".tk-photo"),
    pimg = photo.querySelector("img");
  // the head in the picture (0–1 across and down): hair-top to chin, ear to ear, plus a little air
  const HEAD = { l: 0.135, r: 0.37, t: 0.085, b: 0.6 };
  // the most of the panel the head may take, and where its centre lands in the panel
  const FILL = { w: 0.86, h: 0.62 },
    AT = [0.5, 0.45];
  function frame() {
    const iw = pimg.naturalWidth,
      ih = pimg.naturalHeight;
    if (!iw || !ih) return;
    const S = section.getBoundingClientRect(),
      P = photo.getBoundingClientRect();
    if (!P.width || !P.height) return;
    // as large as the whole head allows, never smaller than the panel, never larger than the
    // section needs: when that covers the section the one picture is the whole backdrop, otherwise
    // its edges fade into a softer copy behind it
    const fit = Math.min((FILL.w * P.width) / ((HEAD.r - HEAD.l) * iw), (FILL.h * P.height) / ((HEAD.b - HEAD.t) * ih)),
      cover = Math.max(S.width / iw, S.height / ih),
      k = Math.max(P.width / iw, P.height / ih, Math.min(fit, cover)),
      covers = k >= cover - 1e-6,
      w = iw * k,
      h = ih * k;
    section.classList.toggle("ab-cover", covers);
    // the head's centre at AT in the panel; the picture's edge never shows inside the panel (nor,
    // when it covers, inside the section)
    let x = P.left + AT[0] * P.width - ((HEAD.l + HEAD.r) / 2) * w,
      y = P.top + AT[1] * P.height - ((HEAD.t + HEAD.b) / 2) * h;
    if (covers) {
      x = Math.min(S.left, Math.max(S.right - w, x));
      y = Math.min(S.top, Math.max(S.bottom - h, y));
    }
    x = Math.min(P.left, Math.max(P.right - w, x));
    y = Math.min(P.top, Math.max(P.bottom - h, y));
    Object.assign(scene.style, {
      width: r2(w) + "px",
      height: r2(h) + "px",
      transform: `translate(${r2(x - S.left)}px, ${r2(y - S.top)}px)`,
    });
    Object.assign(pimg.style, {
      inset: "auto",
      left: r2(x - P.left) + "px",
      top: r2(y - P.top) + "px",
      width: r2(w) + "px",
      height: r2(h) + "px",
      objectFit: "fill",
    });
  }
  const reframe = () => requestAnimationFrame(frame);
  new ResizeObserver(reframe).observe(section);
  new ResizeObserver(reframe).observe(photo);
  pimg.complete ? reframe() : pimg.addEventListener("load", reframe, { once: true });
  document.fonts?.ready.then(reframe);

  /* ---------- the paper: a slow, slight tilt and sheen toward the cursor ---------- */
  if (!rm && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const t = { rx: 0, ry: 0, sx: 50, sy: 35 },
      g = { ...t };
    let raf = 0;
    const tick = () => {
      raf = 0;
      let moving = false;
      for (const k in t) {
        t[k] += (g[k] - t[k]) * 0.05;
        if (Math.abs(g[k] - t[k]) > 0.01) moving = true;
      }
      tk.style.setProperty("--rx", t.rx.toFixed(3) + "deg");
      tk.style.setProperty("--ry", t.ry.toFixed(3) + "deg");
      tk.style.setProperty("--sx", t.sx.toFixed(1) + "%");
      tk.style.setProperty("--sy", t.sy.toFixed(1) + "%");
      if (moving) raf = requestAnimationFrame(tick);
    };
    tk.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || drag) return;
      const r = tk.getBoundingClientRect(),
        x = (e.clientX - r.left) / r.width,
        y = (e.clientY - r.top) / r.height;
      // no tilt: the photo panel is a window onto the backdrop and must stay lined up with it
      g.sx = x * 100;
      g.sy = y * 100;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    tk.addEventListener("pointerleave", () => {
      Object.assign(g, { rx: 0, ry: 0, sx: 50, sy: 35 });
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }

  /* ---------- the tear ---------- */
  // how far the stub has come away (0 attached … 1 about to go), as a transform about its far corner
  const peel = (p) => {
    const up = upright();
    stub.style.transformOrigin = up ? "0% 100%" : "100% 100%";
    return up
      ? `translate(${r2(p * 6)}px, ${r2(p * 10)}px) rotate(${r2(-p * 7)}deg)`
      : `translate(${r2(p * 10)}px, ${r2(p * 4)}px) rotate(${r2(p * 9)}deg)`;
  };

  function tear(from = 0) {
    if (state !== "whole") return;
    state = "tearing";
    tk.classList.add("torn");
    draw(); // both edges turn ragged along the perforation
    stub.style.pointerEvents = "none";
    stub.blur();
    const done = () => {
      state = "torn";
      stub.style.visibility = "hidden";
      tk.dispatchEvent(new CustomEvent("ticket:torn", { bubbles: true }));
    };
    if (rm) return done();
    const up = upright();
    const a = stub.animate(
      [
        { transform: peel(from), easing: "cubic-bezier(.4,0,.7,.4)" },
        { transform: peel(1), offset: 0.38, easing: "cubic-bezier(.3,0,.6,1)" },
        { transform: peel(1.6), offset: 0.52, easing: "cubic-bezier(.55,0,.9,.55)" },
        up
          ? { transform: `translate(-4%, 150%) rotate(-22deg)`, opacity: 0 }
          : { transform: `translate(30%, 120%) rotate(38deg)`, opacity: 0 },
      ],
      { duration: 1250, fill: "forwards" },
    );
    a.finished.then(done, () => {});
  }

  function restore() {
    if (state !== "torn") return;
    state = "whole";
    tk.classList.remove("torn");
    stub.getAnimations().forEach((a) => a.cancel());
    stub.style.visibility = "";
    stub.style.pointerEvents = "";
    stub.style.transform = "";
    draw();
    if (!rm)
      stub.animate(
        [
          { transform: upright() ? "translateY(24%)" : "translateX(24%)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 800, easing: "cubic-bezier(.34,1.35,.64,1)" },
      );
  }
  window.Ticket = { restore, get torn() { return state !== "whole"; } };

  // take hold and pull: it peels with the pointer; far enough and it goes, otherwise it springs back
  let drag = null;
  stub.addEventListener("pointerdown", (e) => {
    if (state !== "whole" || e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, p: 0, moved: false };
    stub.setPointerCapture(e.pointerId);
  });
  stub.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    const pull = upright() ? Math.max(0, dy) : Math.max(0, dx + dy * 0.3);
    drag.p = Math.min(1.1, pull / 90);
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    stub.style.transform = peel(drag.p);
  });
  const release = () => {
    if (!drag) return;
    const { p, moved } = drag;
    drag = null;
    if (!moved) return; // a plain click: the click handler tears it
    stub.dataset.pulled = "1";
    stub.style.transform = "";
    if (p >= 0.7) return tear(p);
    if (!rm)
      stub.animate([{ transform: peel(p) }, { transform: peel(-0.12) }, { transform: "none" }], {
        duration: 620,
        easing: EASE,
      });
  };
  stub.addEventListener("pointerup", release);
  stub.addEventListener("pointercancel", release);
  stub.addEventListener("click", () => {
    if (stub.dataset.pulled) return delete stub.dataset.pulled;
    tear();
  });
})();
