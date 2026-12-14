/* WORKS: a deck of four project cards.
   The deck comes out of the fort's lit gate at the end of the walk, opens into a fan of four cards, and deals one
   project at a time into the featured card above it. After the fifth project the cards gather back into the deck,
   which drops out through the bottom of the screen and the Playground begins.

   One state drives everything (ST below). Its stage value S moves smoothly between whole numbers:
     1  the deck, closed, settled in the middle of the screen
     2  the deck open, four cards fanned along the bottom
     3  a project dealt into the featured card (which one is ST.A)
     4  the deck gathered, gone through the bottom; the Playground on screen
   Every scroll notch, swipe or arrow key moves exactly one step: 1 → 2 → 3 (project 1) → … → project 5 → 4.
   Clicks on cards, the arrows and the dots change ST.A directly; scrolling always continues from ST.A. */

const Works = (() => {
  const worksEl = $("#works"),
    head = $("#wkHead"),
    show = $("#show"),
    big = $("#big"),
    flipper = $("#flipper"),
    bFront = $("#bFront"),
    bBack = $("#bBack"),
    bar = $("#wkBar"),
    dotsEl = $("#dots"),
    countEl = $("#count"),
    flipBtn = $("#flipBtn"),
    backBtn = $("#backBtn"),
    deckEl = $("#deck3d"),
    pickHint = $("#pickHint"),
    pgEl = $("#playground"),
    pgScroll = $("#pgScroll"),
    intro = $("#wkIntro"),
    navWorks = $$('a[data-go="works"]'),
    navPg = $$('a[data-go="playground"]');
  const N = P.length;
  // load every card's art up front, so a card never turns over blank while its picture is still arriving
  P.forEach((p) => {
    if (!p.card) return;
    const im = new Image();
    im.src = p.card;
    im.decode?.().catch(() => {});
  });

  /* ---------- the deck's life: a slow float, a tilt toward the cursor, and gold that catches the light ----------
     AM.x / AM.y: the cursor across the screen (-1 … 1), smoothed. AM.t: seconds, for the float.
     On touch screens there is no cursor: the box only floats and the gold keeps its slow looping sheen. */
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const AM = { x: 0, y: 0, tx: 0, ty: 0, t: 0 };
  const amb = (b, k = 1) =>
    rm
      ? b
      : {
          ...b,
          y: b.y + Math.sin(AM.t * 1.25) * 7 * k,
          rx: b.rx - AM.y * 9 * k + Math.sin(AM.t * 0.8) * 1.6 * k,
          ry: b.ry + AM.x * 14 * k,
          rz: b.rz + Math.sin(AM.t * 0.6) * 0.8 * k,
        };

  // the single source of truth
  const ST = {
    S: 1, // stage, continuous
    tween: null, // {from, to, t0, dur} while S is moving
    A: 0, // the project in the featured card
    swapping: false, // a project change is animating
    flip: 0, // featured card rotation, 0 front / 180 back
    drag: null, // a card being dragged out of the deck (touch)
    hover: -1, // the fan card under the mouse
  };

  /* ---------- easing ---------- */
  // cubic-bezier(.22, 1, .36, 1), solved numerically so the motion matches the CSS transitions exactly
  const bez = (x1, y1, x2, y2) => {
    const cx = 3 * x1,
      bx = 3 * (x2 - x1) - cx,
      ax = 1 - cx - bx,
      cy = 3 * y1,
      by = 3 * (y2 - y1) - cy,
      ay = 1 - cy - by;
    const X = (t) => ((ax * t + bx) * t + cx) * t,
      Y = (t) => ((ay * t + by) * t + cy) * t,
      dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const d = dX(t);
        if (Math.abs(d) < 1e-6) break;
        t -= (X(t) - x) / d;
      }
      return Y(clamp(t));
    };
  };
  const EASE = bez(0.22, 1, 0.36, 1),
    EASE_CSS = "cubic-bezier(.22,1,.36,1)",
    inOut = bez(0.65, 0, 0.35, 1);
  const sm = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };

  /* ---------- the box and the cards ---------- */
  deckEl.insertAdjacentHTML("afterbegin", BOX_HTML);
  deckEl.insertAdjacentHTML(
    "beforeend",
    P.map(
      (p, i) =>
        `<button class="dcard" data-i="${i}" aria-label="${esc(p.t)}, project ${i + 1} of ${N}"><span class="dc-in"><span class="dc-face dc-front">${face(i)}</span><span class="dc-face dc-back">${CARD_BACK}</span><span class="dc-edge"></span></span></button>`,
    ).join(""),
  );
  deckEl.insertAdjacentHTML(
    "beforebegin",
    '<div class="spill" id="spill"></div>',
  ); // flat light, behind the 3D scene
  deckEl.insertAdjacentHTML(
    "afterend",
    '<div class="gateglow" id="gateGlow"></div>',
  ); // the soft light the box is born from
  const gateGlow = $("#gateGlow");
  const box = $("#box"),
    lid = $("#boxLid"),
    spill = $("#spill"),
    floorIn = box.querySelector(".bx-in");
  const cards = $$("#deck3d .dcard");
  dotsEl.innerHTML = P.map(
    (p, i) =>
      `<button data-i="${i}" aria-label="${esc(p.t)}">${IX[i]}</button>`,
  ).join("");

  /* ---------- layout: sizes and positions for the current screen ---------- */
  const L = {};
  function layout() {
    const W = stage.clientWidth,
      H = stage.clientHeight;
    // phones, and tablets held upright, get the stacked layout; wide screens get the side-by-side card
    const mob = W < 768 || (W < 1024 && H / W > 1.15),
      tab = !mob && W < 1024,
      lg = W >= 1440,
      compact = !mob && H < 820; // short screens: a smaller heading and deck so the featured card keeps its room
    Object.assign(L, { W, H, mob, tab, compact });
    worksEl.classList.toggle("is-mob", mob);
    worksEl.classList.toggle("is-tab", tab);
    worksEl.classList.toggle("compact", compact);
    // deck card size, led by the screen height so the deck never crowds the featured card
    L.cw = mob
      ? Math.min(W < 768 ? 78 : 104, W * 0.2, H * 0.1)
      : Math.max(
          60,
          Math.min(lg ? 118 : 108, W * 0.075, H * (compact ? 0.1 : 0.115)),
        );
    L.ch = L.cw * 1.4;
    worksEl.style.setProperty("--cw", L.cw + "px");
    worksEl.style.setProperty("--ch", L.ch + "px");
    const top0 = mob ? 62 : compact ? 70 : 76;
    const fanBottom = mob ? 26 : compact ? 18 : 30;
    const fanH = L.ch * 1.08 + fanBottom + (mob ? 22 : 10);
    const barH = 50,
      gap = compact ? 8 : 12;
    // the featured card is a deck card grown large and laid on its side as a wide banner card on
    // wide screens, and kept upright (5:7) on phones where a sideways card would be too small to read
    const R = mob ? 1.42 : 1.45;
    let fw, fh, headH, showTop;
    head.style.top = top0 + "px";
    // every section title sits at this one height (the Playground's title reads it too)
    const titleTop = top0 + (mob ? 24 : 8);
    intro.style.top = titleTop + "px";
    document.documentElement.style.setProperty("--title-top", titleTop + "px");
    if (mob) {
      head.style.left = "16px";
      head.style.maxWidth = W - 32 + "px";
      headH = head.offsetHeight;
      showTop = top0 + headH + 12;
      fh = Math.min(H - showTop - barH - fanH - 10, Math.min(W - 32, 440) * R);
      fw = fh / R;
    } else {
      const maxW = W - (tab ? 64 : 88) * 2 - 32;
      // first try the heading beside the card (wide screens), which leaves the card the full height
      fh = H - top0 - gap - barH - fanH - gap;
      fw = Math.min(fh * R, maxW, lg ? 1180 : 1060);
      fh = fw / R;
      const room = (W - fw) / 2 - (tab ? 64 : 88) - 24;
      if (room >= 190) {
        const left = Math.max(24, Math.min(W * 0.05, 80));
        head.style.left = left + "px";
        head.style.maxWidth = Math.min(320, room - left + 24) + "px";
        showTop =
          top0 + 4 + Math.max(0, (H - top0 - gap - barH - fanH - gap - fh) / 2);
        worksEl.classList.add("head-side");
        worksEl.classList.remove("head-top");
      } else {
        // heading above the card: kept to one short line so the card keeps its width
        worksEl.classList.remove("head-side");
        worksEl.classList.add("head-top");
        head.style.maxWidth = "640px";
        headH = head.offsetHeight;
        showTop = top0 + headH + gap;
        fh = H - showTop - barH - fanH - gap;
        fw = Math.min(fh * R, maxW, lg ? 1180 : 1060);
        fh = fw / R;
        head.style.left = (W - fw) / 2 + "px";
      }
    }
    if (mob) worksEl.classList.remove("head-side", "head-top");
    L.fw = fw;
    L.fh = fh;
    worksEl.classList.toggle("short", mob ? fh < 420 : fw < 600);
    L.showTop = showTop;
    show.style.top = L.showTop + "px";
    big.style.width = fw + "px";
    big.style.height = fh + "px";
    bar.style.top = L.showTop + fh + (compact ? 4 : 8) + "px";
    // centre of the featured card, used by the deal animation
    L.bx = W / 2;
    L.by = L.showTop + fh / 2;
    // the fan along the bottom centre
    L.fanY = H - fanBottom - L.ch / 2;
    // the cards sit almost side by side so each card's art and name read in full,
    // closing up only when the screen is too narrow for that
    L.spread = Math.min(
      L.cw * (mob ? 0.96 : tab ? 1.02 : 1.08),
      (W - (mob ? 28 : 120) - L.cw) / Math.max(1, N - 1),
    );
    L.rot = mob ? 4 : tab ? 5.5 : 6.5;
    L.arc = L.ch * (mob ? 0.025 : 0.035);
    // the closed deck rests in the middle of the screen, large enough to read as an object
    L.packY = mob ? H * 0.46 : H * 0.5;
    L.boxS = mob ? 1.5 : compact ? 1.45 : 1.65;
    // the box, in its own units: just big enough to hold the cards upright
    L.BW = L.cw * 1.12;
    L.BH = L.ch * 1.08;
    L.BD = L.cw * 0.36;
    L.LH = L.BH * 0.2;
    for (const [k, v] of Object.entries({
      bw: L.BW,
      bh: L.BH,
      bd: L.BD,
      lh: L.LH,
    }))
      box.style.setProperty("--" + k, v + "px");
    // the featured card mimics a deck card while it is dealt: sizes for the cover inside it
    L.land = fw > fh;
    big.style.setProperty("--cvr", L.land ? "90deg" : "0deg");
    big.style.setProperty("--cvw", (L.land ? fh : fw) + "px");
    big.style.setProperty("--cvh", (L.land ? fw : fh) + "px");
    draw();
  }

  /* ---------- poses ---------- */
  // a pose is where something is and how it is turned: x, y (centre, px), z (px), rx, ry, rz (deg), s (scale).
  // Rotations follow CSS: translate, then rotateZ, rotateX, rotateY, then scale.
  const mix = (a, b, t) => ({
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
    rx: lerp(a.rx, b.rx, t),
    ry: lerp(a.ry, b.ry, t),
    rz: lerp(a.rz, b.rz, t),
    s: lerp(a.s, b.s, t),
  });
  const seg01 = (v, a, b) => clamp((v - a) / (b - a));
  const RAD = Math.PI / 180;
  // a point given in the box's own space, placed in the scene by the box's pose
  function place(o, p) {
    let [x, y, z] = [p.x * o.s, p.y * o.s, p.z * o.s];
    let c = Math.cos(o.ry * RAD),
      s = Math.sin(o.ry * RAD);
    [x, z] = [x * c + z * s, -x * s + z * c];
    c = Math.cos(o.rx * RAD);
    s = Math.sin(o.rx * RAD);
    [y, z] = [y * c - z * s, y * s + z * c];
    c = Math.cos(o.rz * RAD);
    s = Math.sin(o.rz * RAD);
    [x, y] = [x * c - y * s, x * s + y * c];
    return { x: o.x + x, y: o.y + y, z: o.z + z };
  }
  // the box at rest: turned to show its DK spine and a little of its top
  const boxRest = () =>
    amb({
      x: L.W / 2,
      y: L.packY,
      z: 0,
      rx: -14,
      ry: 34,
      rz: -3,
      s: L.boxS,
    });
  // the box opened: facing you, a little lower, tipped so you can see into it
  const boxOpen = () =>
    amb({
      x: L.W / 2,
      y: L.H * (L.mob ? 0.55 : 0.58),
      z: 0,
      rx: -18,
      ry: 8,
      rz: 0,
      s: L.boxS * 0.92,
    });
  // the box out of sight below the screen
  const boxBelow = () => ({
    ...boxOpen(),
    y: L.H + L.BH * L.boxS * 1.3,
    rx: -24,
  });
  // the open fan: face up, a gentle arc, the middle card in front
  const fanPose = (i) => {
    const d = i - (N - 1) / 2;
    // each card breathes a little out of step with its neighbours and leans toward the cursor
    const ph = rm ? 0 : Math.sin(AM.t * 1.1 + i * 1.3);
    return {
      x: L.W / 2 + d * L.spread,
      y: L.fanY + d * d * L.arc + ph * 2.5,
      z: -Math.abs(d) * 8,
      rx: -AM.y * 7,
      ry: AM.x * 9,
      rz: d * L.rot + ph * 0.4,
      s: 1,
    };
  };
  // a card standing inside the box (face away from you), lifted out by `rise` (0 inside, 1 clear of the box)
  function inBox(i, b, rise) {
    const p = place(b, {
      x: 0,
      y: L.BH / 2 - L.ch / 2 - 3 - rise * L.ch * 0.98,
      z: L.BD / 2 - (i + 0.7) * (L.BD / (N + 0.6)),
    });
    return { ...p, rx: b.rx, ry: b.ry + 180, rz: b.rz, s: b.s };
  }
  // a card on its way from the box to its place in the fan (fly 0 → 1), turning face up as it travels
  function flying(i, b, rise, fly) {
    const a = inBox(i, b, rise);
    if (fly <= 0) return a;
    const o = mix(a, fanPose(i), fly);
    const lift = Math.sin(Math.PI * fly);
    o.z += lift * (L.mob ? 80 : 150);
    o.y -= lift * L.ch * 0.35;
    o.ry = lerp(b.ry + 180, 0, inOut(fly));
    return o;
  }

  /* ---------- the whole sequence as a function of the stage S ---------- */
  // returns the box pose, the lid angle, the light inside, and every card's pose
  function scene(S) {
    const out = { cards: [], lidA: 0, glow: 0, boxVis: true };
    if (S <= 1) {
      const b = boxRest();
      out.box = b;
      for (let i = 0; i < N; i++)
        out.cards.push({ pose: inBox(i, b, 0), hidden: true });
      return out;
    }
    if (S < 2) {
      // the box turns to face you and opens. One card at a time rises straight up out of the opening,
      // and only once it is clear of the box does it fly to its place in the fan. Then the empty box sinks away.
      const u = S - 1;
      let b = mix(boxRest(), boxOpen(), EASE(seg01(u, 0, 0.18)));
      out.lidA = 118 * inOut(seg01(u, 0.08, 0.24));
      out.glow = seg01(u, 0.12, 0.24) * (1 - seg01(u, 0.84, 0.96));
      const bFly = b; // cards leave from the box where it stands
      b = mix(b, boxBelow(), inOut(seg01(u, 0.93, 1)));
      out.box = b;
      for (let i = 0; i < N; i++) {
        const t0 = 0.24 + i * 0.105;
        const rise = inOut(seg01(u, t0, t0 + 0.11));
        const fly = inOut(seg01(u, t0 + 0.11, t0 + 0.3));
        out.cards.push({
          pose: flying(i, bFly, rise, fly),
          hidden: rise <= 0,
          rise,
          fly,
        });
      }
      return out;
    }
    if (S <= 3) {
      out.box = boxBelow();
      out.boxVis = false;
      out.lidA = 118;
      for (let i = 0; i < N; i++)
        out.cards.push({ pose: fanPose(i), hidden: false, rise: 1, fly: 1 });
      return out;
    }
    // closing: the open box comes back up; one card at a time flies to just above the opening and sinks straight in,
    // the last card out going in first. Then the lid shuts and the box drops out through the bottom.
    const v = S - 3;
    let b = mix(boxBelow(), boxOpen(), EASE(seg01(v, 0.06, 0.2)));
    out.lidA = 118 * (1 - inOut(seg01(v, 0.82, 0.9)));
    out.glow = seg01(v, 0.12, 0.24) * (1 - seg01(v, 0.78, 0.88));
    const bIn = b;
    const exitPose = {
      ...boxOpen(),
      ry: 0,
      rx: -10,
      y: L.H + L.BH * L.boxS * 1.4,
    };
    b = mix(b, exitPose, inOut(seg01(v, 0.9, 1)));
    out.box = b;
    for (let i = 0; i < N; i++) {
      const k = N - 1 - i;
      const t0 = 0.2 + k * 0.12;
      const fly = 1 - inOut(seg01(v, t0, t0 + 0.08));
      const rise = 1 - inOut(seg01(v, t0 + 0.08, t0 + 0.12));
      const inside = rise <= 0 && fly <= 0;
      out.cards.push({
        pose: inside ? inBox(i, b, 0) : flying(i, bIn, rise, fly),
        hidden: inside,
        rise,
        fly,
      });
    }
    return out;
  }

  /* ---------- per-frame drawing ---------- */
  let walkP = 0; // the walk's progress while the hero plays (0..1)
  const tf = (o, w, h) =>
    `translate3d(${f(o.x - w / 2)}px,${f(o.y - h / 2)}px,${f(o.z)}px) rotateZ(${f(o.rz)}deg) rotateX(${f(o.rx)}deg) rotateY(${f(o.ry)}deg) scale(${f(o.s)})`;
  // how far the featured card has been dealt out of the fan (0 = it is a fan card, 1 = it is the featured card)
  function dealt(S) {
    if (S <= 2) return 0;
    if (S <= 3) return S - 2;
    return 1 - clamp((S - 3) / 0.24);
  }
  // the featured card's transform when it is a fan card at pose o (a portrait card rotated into the landscape box)
  function bigFrom(o) {
    const sc = L.land ? L.ch / L.fw : L.cw / L.fw;
    return {
      x: o.x - L.bx,
      y: o.y - L.by,
      r: o.rz + (L.land ? -90 : 0),
      s: sc * o.s,
    };
  }
  const bigTf = (b) =>
    `translate(${f(b.x)}px,${f(b.y)}px) rotate(${f(b.r)}deg) scale(${b.s.toFixed(4)})`;

  function draw() {
    if (!L.W) return;
    const inWalk = cur < 1;
    const S = inWalk ? 1 : ST.S;
    const sc = scene(S);
    // during the walk the closed box comes out of the lit gate: small and far, then forward, larger, turning to show its spine
    const e = inWalk ? clamp((walkP - 0.52) / 0.48) : 1;
    if (inWalk) {
      const g = gatePoint();
      const eo = inOut(e);
      const from = {
        x: g.x,
        y: g.y,
        z: 0,
        rx: 4,
        ry: -34,
        rz: 0,
        s: Math.max(0.05, (g.w * 0.5) / L.BW),
      };
      const b = mix(from, boxRest(), eo);
      b.rx += Math.sin(Math.PI * eo) * 10;
      b.z += Math.sin(Math.PI * eo) * 140;
      sc.box = b;
    }
    // in the hero the box is only a soft blur of light in the gate. As you walk in, the light drifts forward and grows,
    // then thins away to reveal the deck box inside it.
    const gl = inWalk
      ? seg01(walkP, 0.4, 0.56) * (1 - seg01(walkP, 0.8, 0.97))
      : 0;
    if (gl > 0) {
      const g = gatePoint(),
        eo = inOut(e);
      const cx = lerp(g.x, sc.box.x, eo),
        cy = lerp(g.y, sc.box.y, eo);
      const size = Math.max(g.w * 0.9, L.BW * sc.box.s * 2.1);
      gateGlow.style.transform = `translate(${f(cx)}px,${f(cy)}px) translate(-50%,-50%)`;
      gateGlow.style.width = gateGlow.style.height = f(size) + "px";
      gateGlow.style.filter = `blur(${f(size * 0.1)}px)`;
    }
    gateGlow.style.opacity = f(gl);
    gateGlow.style.visibility = gl > 0 ? "visible" : "hidden";
    worksEl.style.visibility =
      (inWalk && walkP < 0.4) || S >= 4 ? "hidden" : "visible";
    // the box
    box.style.transform = `translate3d(${f(sc.box.x)}px,${f(sc.box.y)}px,${f(sc.box.z)}px) rotateZ(${f(sc.box.rz)}deg) rotateX(${f(sc.box.rx)}deg) rotateY(${f(sc.box.ry)}deg) scale(${f(sc.box.s)})`;
    // (children set to visible would show through a hidden parent, so the box follows the section explicitly)
    box.style.visibility =
      sc.boxVis && !(inWalk && walkP < 0.62) && S < 4 ? "visible" : "hidden";
    lid.style.transform = `translate3d(0,calc(var(--bh) / -2),calc(var(--bd) / -2)) rotateX(${f(sc.lidA)}deg)`;
    floorIn.style.setProperty("--g", f(sc.glow)); // opacity here would flatten the 3D box, so the light fades through its colours
    // light spilling out of the open box, drawn flat behind it
    const mouth = place(sc.box, { x: 0, y: -L.BH / 2, z: 0 });
    spill.style.transform = `translate(${f(mouth.x)}px,${f(mouth.y)}px) translate(-50%,-50%) scale(${f(sc.box.s)})`;
    spill.style.opacity = f(sc.glow);
    // the cards
    const D = dealt(S);
    cards.forEach((el, i) => {
      let o = sc.cards[i].pose;
      if (ST.drag && ST.drag.i === i) o = ST.drag.pose;
      else if (ST.hover === i && S >= 1.999 && S <= 3.001 && !L.mob) {
        o = { ...o, y: o.y - L.ch * 0.1, z: o.z + 30, rz: o.rz * 0.7 };
      }
      el.style.transform = tf(o, L.cw, L.ch);
      // while a card is in the box, the part below the box's rim is hidden: it reads as coming out of the opening
      const c = sc.cards[i];
      let clipB = 0;
      if (!inWalk && S > 1 && c.fly <= 0 && !(ST.drag && ST.drag.i === i)) {
        const top = L.BH / 2 - L.ch - 3 - c.rise * L.ch * 0.98,
          rim = -L.BH / 2 + L.LH;
        clipB = L.ch - clamp(rim - top, 0, L.ch);
      }
      el.style.setProperty("--clipB", f(clipB) + "px");
      el.style.visibility =
        sc.cards[i].hidden && !inWalk
          ? "hidden"
          : sc.cards[i].hidden
            ? "hidden"
            : "visible";
      // the featured project's card is out of the deck: its slot keeps a faint outline
      const out = i === ST.A && D > 0.02 && !(ST.drag && ST.drag.i === i);
      el.classList.toggle("out", out);
    });
    deckEl.style.visibility = inWalk && walkP < 0.62 ? "hidden" : ""; // the box appears inside the light (no opacity: it would flatten the 3D scene)
    deckEl.classList.toggle("lift", !!ST.drag); // a dragged card travels in front of the featured card
    // the featured card follows the deal unless a timed animation is running on it
    if (!ST.swapping) {
      big.classList.toggle("anim", D > 0 && D < 1);
      show.style.visibility = D > 0 ? "visible" : "hidden";
      if (D > 0 && D < 1) {
        const from = bigFrom(fanPose(ST.A));
        const t = EASE(D);
        big.style.transform = bigTf({
          x: lerp(from.x, 0, t),
          y: lerp(from.y, 0, t),
          r: lerp(from.r, 0, t),
          s: lerp(from.s, 1, t),
        });
        flipper.style.transform = `rotateY(${f(lerp(180, 0, inOut(clamp((D - 0.12) / 0.75))))}deg)`;
      } else if (D >= 1) {
        big.style.transform = fine && !rm
          ? `rotateX(${f(-AM.y * 3.5)}deg) rotateY(${f(AM.x * 5)}deg)`
          : "none";
        flipper.style.transform = `rotateY(${ST.flip}deg)`;
      }
    }
    // the side arrows and the bar appear once a project is dealt
    const ui = clamp((D - 0.6) / 0.4);
    $$("#show .arw").forEach((b) => (b.style.opacity = f(ui)));
    bar.style.opacity = f(ui);
    bar.style.visibility = ui > 0.05 ? "visible" : "hidden";
    // heading: in with the box, out as the box leaves
    const hIn = inWalk
      ? clamp((walkP - 0.86) / 0.14)
      : 1 - clamp((S - 3.5) / 0.28);
    // the big centred title stands behind the box while it opens and fans out,
    // then hands over to the small heading once a project is dealt
    const iOut = inWalk ? 0 : clamp((S - 2) / 0.45);
    const iIn = EASE(hIn) * (1 - EASE(iOut));
    intro.style.opacity = f(iIn);
    intro.style.transform = `translateY(${f(-iOut * 24 + (1 - EASE(hIn)) * 20)}px)`;
    const hd = EASE(hIn) * (inWalk ? 0 : EASE(clamp((S - 2.45) / 0.5)));
    head.style.opacity = f(hd);
    head.style.transform = `translateY(${f((1 - hd) * 14)}px)`;
    pickHint.style.opacity = f(L.mob && S >= 1.9 && S <= 2.1 ? 1 : 0);
    // the Playground rises in after the box has gone
    const dIn = S >= 3 ? clamp((S - 3.82) / 0.18) : 0;
    pgEl.style.opacity = f(EASE(dIn));
    pgEl.style.visibility = dIn > 0 ? "visible" : "hidden";
    pgEl.firstElementChild.style.transform =
      `translateY(${f((1 - EASE(dIn)) * 28)}px)`;
    navWorks.forEach((a) => a.classList.toggle("on", cur >= 1 && S < 3.6));
    boardNav();
  }

  /* the nav marks Playground or About, depending on how far down the board you are */
  function boardNav() {
    // looked up here (not above) because the first draw can run before this part of the file
    const aboutEl = document.getElementById("about"),
      navAbout = document.querySelectorAll('a[data-go="about"]');
    const onBoard = cur >= 1 && ST.S >= 3.6;
    const atAbout =
      onBoard && aboutEl && aboutEl.getBoundingClientRect().top < innerHeight * 0.45;
    navPg.forEach((a) => a.classList.toggle("on", onBoard && !atAbout));
    navAbout.forEach((a) => a.classList.toggle("on", !!atAbout));
  }
  pgScroll?.addEventListener("scroll", boardNav, { passive: true });

  /* the Playground board scrolls on its own; past its top, a scroll up carries on into Works */
  const inBoard = (t) => pgScroll && pgScroll.contains(t) && ST.S >= 3.9;
  const boardCanScroll = (dir) =>
    dir > 0
      ? pgScroll.scrollTop + pgScroll.clientHeight < pgScroll.scrollHeight - 1
      : pgScroll.scrollTop > 0;

  /* ---------- the stage tween ---------- */
  const DUR = { 1: 3400, 2: 1000, 3: 3400 }; // ms to cross from n to n+1
  let raf2 = 0,
    afterTween = null; // run once when the current stage move ends
  function frame(ts) {
    raf2 = 0;
    const tw = ST.tween;
    if (tw) {
      const k = clamp((ts - tw.t0) / tw.dur);
      // linear in time across the stages; each stage already eases its own motion
      ST.S = lerp(tw.from, tw.to, k);
      if (k >= 1) {
        ST.S = tw.to;
        ST.tween = null;
        settle();
        if (afterTween) {
          const fn = afterTween;
          afterTween = null;
          fn();
        }
      }
    }
    draw();
    if (ST.tween) raf2 = requestAnimationFrame(frame);
  }
  function goStage(to) {
    to = clamp(to, 1, 4);
    if (to === ST.S && !ST.tween) return;
    const from = ST.S;
    let dur = 0;
    const a = Math.min(from, to),
      b = Math.max(from, to);
    for (let n = 1; n < 4; n++)
      dur += Math.max(0, Math.min(b, n + 1) - Math.max(a, n)) * DUR[n];
    if (to < from) dur *= 0.8;
    ST.tween = { from, to, t0: performance.now(), dur: rm ? 1 : dur };
    if (to >= 3 && from !== 3) {
      fill(ST.A);
      setFlip(0, true);
    }
    if (!raf2) raf2 = requestAnimationFrame(frame);
    wake();
  }
  // after a stage move ends: focus and accessibility follow the visible state
  function settle() {
    const S = ST.S;
    big.classList.remove("anim");
    bFront.inert = !(S === 3 && ST.flip === 0);
    bBack.inert = !(S === 3 && ST.flip === 180);
    cards.forEach((c, i) =>
      c.setAttribute("aria-pressed", S === 3 && i === ST.A ? "true" : "false"),
    );
    worksEl.setAttribute("aria-hidden", S === 4 ? "true" : "false");
  }

  /* ---------- the featured card ---------- */
  function fill(i) {
    bFront.innerHTML = frontHTML(i);
    bBack.innerHTML = backHTML(i);
    countEl.textContent = `${i + 1} / ${N}`;
    $$("#dots button").forEach((b) =>
      b.setAttribute("aria-current", +b.dataset.i === i ? "true" : "false"),
    );
    big.setAttribute("aria-label", `${P[i].t}, project ${i + 1} of ${N}`);
  }
  function setFlip(d, instant) {
    ST.flip = d;
    if (instant) flipper.classList.add("nt");
    flipper.style.transform = `rotateY(${d}deg)`;
    if (instant) {
      void flipper.offsetWidth;
      flipper.classList.remove("nt");
    }
    flipBtn.querySelector("span").textContent = d ? "Flip back" : "Flip card";
    bFront.inert = !!d;
    bBack.inert = !d;
  }

  // change the featured project while one is showing.
  //   'slide': the card leaves sideways and the next enters from the other side (scroll, arrows, dots, swipe)
  //   'deal' : the chosen card comes up out of the deck into place (a click or a drag on a deck card)
  function swapTo(j, mode, fromPose) {
    j = (j + N) % N;
    if (ST.swapping || j === ST.A) return;
    const dir = j > ST.A ? 1 : -1;
    ST.swapping = true;
    // the old featured card leaves as a copy, so the real one can start its entrance straight away
    const ghost = big.cloneNode(true);
    ghost.removeAttribute("id");
    ghost.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    ghost.setAttribute("aria-hidden", "true");
    ghost.classList.add("leaving");
    show.insertBefore(ghost, big);
    const gOut = ghost.animate(
      [
        { transform: big.style.transform || "none", opacity: 1 },
        {
          transform: `translateX(${-dir * (mode === "deal" ? 50 : 70)}%) rotateY(${dir * 24}deg) scale(.92)`,
          opacity: 0,
        },
      ],
      {
        duration: rm ? 1 : 380,
        easing: "cubic-bezier(.55,0,.75,.35)",
        fill: "forwards",
      },
    );
    gOut.onfinish = () => ghost.remove();
    ST.A = j;
    fill(j);
    setFlip(0, true);
    draw();
    let inn;
    if (mode === "deal") {
      const fromB = bigFrom(fromPose || fanPose(j));
      big.classList.add("anim");
      inn = big.animate([{ transform: bigTf(fromB) }, { transform: "none" }], {
        duration: rm ? 1 : 820,
        easing: EASE_CSS,
      });
      flipper.animate(
        [
          { transform: "rotateY(180deg)" },
          { transform: "rotateY(180deg)", offset: 0.18 },
          { transform: "rotateY(0deg)" },
        ],
        { duration: rm ? 1 : 820, easing: "cubic-bezier(.5,0,.2,1)" },
      );
    } else {
      inn = big.animate(
        [
          {
            transform: `translateX(${dir * 70}%) rotateY(${-dir * 24}deg) scale(.92)`,
            opacity: 0,
          },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: rm ? 1 : 640,
          delay: rm ? 0 : 170,
          easing: EASE_CSS,
          fill: "backwards",
        },
      );
    }
    inn.onfinish = () => {
      big.classList.remove("anim");
      ST.swapping = false;
      settle();
      draw();
    };
  }

  // choose project j from anywhere in Works (a deck card, a dot, the nav)
  function select(j, mode = "deal", fromPose) {
    if (cur < 1 || ST.tween || ST.swapping) return;
    if (ST.S === 1) {
      ST.A = j;
      goStage(3);
    } else if (ST.S === 2 || ST.S === 4) {
      ST.A = j;
      if (mode === "deal" && ST.S === 2 && fromPose) {
        // a card dragged out of the open deck: deal it from where the finger left it
        fill(j);
        setFlip(0, true);
        ST.S = 3;
        settle();
        ST.swapping = true;
        draw();
        big.classList.add("anim");
        show.style.visibility = "visible";
        big.animate(
          [{ transform: bigTf(bigFrom(fromPose)) }, { transform: "none" }],
          {
            duration: rm ? 1 : 760,
            easing: EASE_CSS,
          },
        ).onfinish = () => {
          ST.swapping = false;
          big.classList.remove("anim");
          draw();
        };
        flipper.animate(
          [
            { transform: "rotateY(180deg)" },
            { transform: "rotateY(180deg)", offset: 0.15 },
            { transform: "rotateY(0deg)" },
          ],
          { duration: rm ? 1 : 760, easing: "cubic-bezier(.5,0,.2,1)" },
        );
      } else goStage(3);
    } else if (ST.S === 3) swapTo(j, mode, fromPose);
  }

  /* ---------- one step per notch ---------- */
  function step(dir) {
    if (anim) return;
    if (cur < 1) {
      if (dir > 0) goTo(1);
      return;
    }
    if (ST.tween || ST.swapping) return;
    const S = ST.S;
    if (dir > 0) {
      if (S === 1) goStage(2);
      else if (S === 2) {
        ST.A = 0;
        goStage(3);
      } else if (S === 3) {
        if (ST.A < N - 1) swapTo(ST.A + 1, "slide");
        else goStage(4);
      }
    } else {
      if (S === 4) {
        ST.A = N - 1;
        goStage(3);
      } else if (S === 3) {
        if (ST.A > 0) swapTo(ST.A - 1, "slide");
        else goStage(2);
      } else if (S === 2) goStage(1);
      else if (S === 1) goTo(0);
    }
  }
  const busy = () => !!(anim || ST.tween || ST.swapping || jumping);

  /* ---------- input: wheel, touch, keys ---------- */
  // a notch is one gesture: after a step, further wheel events are swallowed until the motion ends and the wheel rests
  let wheelLock = false,
    lastWheel = 0;
  function unlockWheelWhenQuiet() {
    if (!wheelLock) return;
    if (!busy() && performance.now() - lastWheel > 160) wheelLock = false;
    else setTimeout(unlockWheelWhenQuiet, 60);
  }
  function bindInput() {
    addEventListener(
      "wheel",
      (e) => {
        if (!mnav.hidden) return;
        if (e.target.closest(".bk")) return; // the back of the card can scroll its own text
        if (inBoard(e.target)) {
          const dir = e.deltaY > 0 ? 1 : -1;
          if (boardCanScroll(dir)) return; // the board scrolls itself
          if (dir > 0) return e.preventDefault(); // already at the bottom
        }
        e.preventDefault();
        lastWheel = performance.now();
        if (wheelLock || Math.abs(e.deltaY) < 4) return;
        wheelLock = true;
        step(e.deltaY > 0 ? 1 : -1);
        setTimeout(unlockWheelWhenQuiet, 60);
      },
      { passive: false },
    );
    // touch: a vertical swipe is a step; a horizontal swipe on the featured card changes project
    let t0 = null;
    addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return (t0 = null);
        t0 = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          done: false,
          onBig: !!e.target.closest("#big"),
          board: inBoard(e.target),
        };
      },
      { passive: true },
    );
    addEventListener(
      "touchmove",
      (e) => {
        if (!t0 || !mnav.hidden || ST.drag) return;
        if (e.target.closest(".bk")) return;
        const dx = e.touches[0].clientX - t0.x,
          dy = e.touches[0].clientY - t0.y;
        // on the Playground board the finger scrolls the board; pulling down at its top goes back to Works
        if (t0.board && (dy < 0 || pgScroll.scrollTop > 0)) return;
        e.preventDefault();
        if (t0.done) return;
        if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx) * 1.2) {
          t0.done = true;
          step(dy < 0 ? 1 : -1);
        } else if (
          t0.onBig &&
          ST.S === 3 &&
          Math.abs(dx) > 44 &&
          Math.abs(dx) > Math.abs(dy) * 1.2
        ) {
          t0.done = true;
          if (!busy()) swapTo(ST.A + (dx < 0 ? 1 : -1), "slide");
        }
      },
      { passive: false },
    );
    addEventListener("touchend", () => (t0 = null), { passive: true });
    addEventListener("keydown", (e) => {
      if (!mnav.hidden) return;
      const inField = e.target.closest("input,textarea");
      if (inField) return;
      const onControl = e.target.closest("button,a");
      if (
        ["ArrowDown", "PageDown"].includes(e.key) ||
        (e.key === " " && !onControl)
      ) {
        e.preventDefault();
        step(1);
      } else if (["ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        step(-1);
      } else if (
        cur >= 1 &&
        ST.S === 3 &&
        !busy() &&
        (e.key === "ArrowRight" || e.key === "ArrowLeft")
      ) {
        e.preventDefault();
        swapTo(ST.A + (e.key === "ArrowRight" ? 1 : -1), "slide");
      } else if (e.key === "Escape" && cur >= 1 && ST.S === 3 && !busy())
        goStage(2);
      else if (e.key === "Enter" && cur < 1 && !onControl) {
        e.preventDefault();
        step(1);
      }
    });

    /* deck cards: hover lifts, click deals, and on touch screens a card can be dragged up out of the deck */
    cards.forEach((el, i) => {
      el.addEventListener("pointerenter", (e) => {
        if (e.pointerType === "mouse") {
          ST.hover = i;
          draw();
        }
      });
      el.addEventListener("pointerleave", () => {
        if (ST.hover === i) {
          ST.hover = -1;
          draw();
        }
      });
      el.addEventListener("pointerdown", (e) => {
        if (
          e.pointerType === "mouse" ||
          cur < 1 ||
          busy() ||
          !(ST.S === 2 || ST.S === 3)
        )
          return;
        if (ST.S === 3 && i === ST.A) return;
        ST.drag = {
          i,
          x0: e.clientX,
          y0: e.clientY,
          id: e.pointerId,
          moved: false,
          pose: fanPose(i),
        };
        try {
          el.setPointerCapture(e.pointerId);
        } catch (_) {}
      });
      el.addEventListener("pointermove", (e) => {
        const d = ST.drag;
        if (!d || d.i !== i || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x0,
          dy = e.clientY - d.y0;
        if (!d.moved && Math.hypot(dx, dy) < 8) return;
        d.moved = true;
        // the card follows the finger, comes forward and straightens as it rises towards the featured card
        const base = fanPose(i),
          q = clamp(-dy / Math.max(80, base.y - L.by));
        d.q = q;
        d.pose = {
          x: base.x + dx * 0.9,
          y: base.y + Math.min(dy, 30),
          z: base.z + 60 + q * 120,
          rx: 0,
          ry: 0,
          rz: base.rz * (1 - q),
          s: 1 + q * 0.35 + 0.06,
        };
        draw();
      });
      const end = (e, cancel) => {
        const d = ST.drag;
        if (!d || d.i !== i || e.pointerId !== d.id) return;
        ST.drag = null;
        if (!d.moved) {
          draw();
          return; // a tap: the click handler below deals the card
        }
        el.dataset.dragged = "1";
        setTimeout(() => delete el.dataset.dragged, 50);
        if (!cancel && d.q > 0.3) select(i, "deal", d.pose);
        draw(); // otherwise it falls back into its place in the deck
      };
      el.addEventListener("pointerup", (e) => end(e, false));
      el.addEventListener("pointercancel", (e) => end(e, true));
      el.addEventListener("click", () => {
        if (el.dataset.dragged) return;
        if (ST.S === 1 && cur >= 1 && !busy()) return goStage(2);
        select(i, "deal");
      });
    });

    $$("#works .arw").forEach((b) =>
      b.addEventListener("click", () => {
        if (ST.S === 3 && !busy()) swapTo(ST.A + +b.dataset.dir, "slide");
      }),
    );
    dotsEl.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) select(+b.dataset.i, "slide");
    });
    flipBtn.addEventListener("click", () => {
      if (ST.S === 3 && !busy()) setFlip(ST.flip ? 0 : 180);
    });
    backBtn.addEventListener("click", () => {
      if (ST.S === 3 && !busy()) goStage(2);
    });
    big.addEventListener("click", (e) => {
      const b = e.target.closest("[data-cs]");
      if (b)
        toast(
          `${b.dataset.cs} pages for ${P[ST.A].t} arrive in a later build.`,
        );
    });
  }

  /* ---------- outside entry points ---------- */
  // jump to a stage from the nav: walk in first if we are still in the hero
  /* the ambient loop: runs only while the deck is on screen */
  const golds = () => [
    ...box.querySelectorAll(".bx-gold"),
    ...deckEl.querySelectorAll(".cf-frame"),
    bFront,
  ];
  let goldEls = [],
    raf3 = 0;
  const onDeck = () =>
    !document.hidden && cur > 0.55 && ST.S < 3.95 && !jumping;
  function ambient(ts) {
    raf3 = 0;
    if (!onDeck()) return;
    AM.t = ts / 1000;
    AM.x += (AM.tx - AM.x) * 0.07;
    AM.y += (AM.ty - AM.y) * 0.07;
    // the stage tween and the walk draw on their own frames; otherwise this loop does
    if (!ST.tween && !anim) draw();
    if (fine) glare();
    raf3 = requestAnimationFrame(ambient);
  }
  function wake() {
    if (!rm && !raf3 && onDeck()) raf3 = requestAnimationFrame(ambient);
  }
  // the glint sits where the gold is nearest the cursor, and slides along the lines as the cursor moves
  function glare() {
    if (!goldEls.length) goldEls = golds();
    const rs = goldEls.map((el) => el.getBoundingClientRect());
    rs.forEach((r, i) => {
      if (!r.width) return;
      const gx = clamp((AM.cx - r.left) / r.width, -0.25, 1.25),
        gy = clamp((AM.cy - r.top) / r.height, -0.25, 1.25);
      const el = goldEls[i];
      el.style.setProperty("--gx", f(gx * 100) + "%");
      el.style.setProperty("--gy", f(gy * 100) + "%");
    });
    worksEl.style.setProperty("--gp", f(150 + AM.x * 70) + "%");
  }
  if (fine && !rm) {
    worksEl.classList.add("glare");
    AM.cx = innerWidth / 2;
    AM.cy = -200;
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse") return;
        AM.cx = e.clientX;
        AM.cy = e.clientY;
        AM.tx = (e.clientX / innerWidth) * 2 - 1;
        AM.ty = (e.clientY / innerHeight) * 2 - 1;
        wake();
      },
      { passive: true },
    );
  }
  document.addEventListener("visibilitychange", wake);

  /* ---------- the nav: going straight to a section ----------
     Scrolling always plays the full walk and the deck in order. A nav link or the logo does not:
     a veil sweeps across, the page changes behind it, and the section plays only its last beat
     (the hero's name rising, the featured card landing, the Playground arriving) as the veil lifts. */
  const veil = $("#veil"),
    veilT = $("#veilT");
  const NAMES = ["Home", "Works", "Playground"];
  let jumping = false;
  const here = () => (cur < 0.5 ? 0 : ST.S >= 3.6 ? 2 : 1);
  // where on the Playground board a jump lands: its top, or a section further down it (About)
  let boardAnchor = null;
  const boardY = () => {
    const el = boardAnchor && document.getElementById(boardAnchor);
    return el ? Math.max(0, el.getBoundingClientRect().top - pgScroll.getBoundingClientRect().top + pgScroll.scrollTop - 8) : 0;
  };
  function navTo(stageTo, anchor = null) {
    if (jumping) return;
    const want = stageTo === 0 ? 0 : stageTo === 4 ? 2 : 1;
    const now = here();
    boardAnchor = anchor;
    if (want === now) {
      // already there: just finish the move in place (open the deck to a project, or settle the hero)
      if (want === 1 && !busy() && ST.S < 3) goStage(3);
      if (want === 0 && cur > 0 && !anim) goTo(0, 900);
      // already on the board (e.g. from the footer): glide to its top, or down to About
      if (want === 2) pgScroll.scrollTo({ top: boardY(), behavior: rm ? "auto" : "smooth" });
      return;
    }
    jump(want, now);
  }
  function land(want) {
    // stop whatever was moving, then set the page to just before the section's last beat
    anim = null;
    onArrive = null;
    ST.tween = null;
    afterTween = null;
    ST.swapping = false;
    big.getAnimations().forEach((a) => a.cancel());
    setFlip(0, true);
    const t = performance.now() / 1000;
    if (want === 0) {
      reset();
      cur = 0.16;
      render(cur, t);
      goTo(0, 1200);
      return;
    }
    cur = 1;
    render(cur, t);
    if (want === 1) {
      ST.S = 2.4;
      fill(ST.A);
      draw();
      goStage(3);
    } else {
      ST.S = 3.78;
      pgScroll.scrollTop = boardY();
      draw();
      goStage(4);
    }
  }
  function jump(want, now) {
    jumping = true;
    const dir = want > now ? 1 : -1; // moving down the site: the veil rises from below; going back: it falls from above
    veilT.textContent = NAMES[want];
    veil.hidden = false;
    veil.style.setProperty("--dir", dir);
    veil.classList.toggle("down", dir < 0);
    const io = "cubic-bezier(.65,0,.35,1)";
    const inK = rm
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { transform: `translateY(${dir * 100}%)` },
          { transform: "translateY(0)" },
        ];
    const outK = rm
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { transform: "translateY(0)" },
          { transform: `translateY(${-dir * 100}%)` },
        ];
    const lab = veilT.parentElement;
    lab.animate(
      [
        { opacity: 0, transform: `translateY(${dir * 18}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: rm ? 1 : 420, delay: rm ? 0 : 260, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" },
    );
    veil
      .animate(inK, { duration: rm ? 160 : 620, easing: io, fill: "both" })
      .finished.then(() => {
        land(want);
        return new Promise((r) => setTimeout(r, rm ? 60 : 220));
      })
      .then(() => {
        lab.animate(
          [{ opacity: 1 }, { opacity: 0, transform: `translateY(${-dir * 14}px)` }],
          { duration: rm ? 1 : 240, easing: "ease-in", fill: "both" },
        );
        return veil.animate(outK, {
          duration: rm ? 200 : 760,
          easing: io,
          fill: "both",
        }).finished;
      })
      .then(() => {
        veil.getAnimations().forEach((a) => a.cancel());
        lab.getAnimations().forEach((a) => a.cancel());
        veil.hidden = true;
        jumping = false;
        wake();
      });
  }
  function reset() {
    // back to the hero: the deck closes instantly so it can return into the gate
    ST.tween = null;
    ST.S = 1;
    ST.swapping = false;
    big.getAnimations().forEach((a) => a.cancel());
    setFlip(0, true);
    settle();
    draw();
  }

  fill(0);
  setFlip(0, true);
  settle();
  return {
    layout,
    bindInput,
    navTo,
    reset,
    // called by the hero on every frame of the walk
    walk(p) {
      walkP = p;
      if (p < 1 && ST.S !== 1) reset();
      draw();
      wake();
    },
  };
})();
