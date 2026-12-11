/* PROJECTS: the four case studies that fill the Works deck, and the markup for each card.
   Everything is placeholder content until the real projects arrive. Each project has:
   t title · c category · n number word · one short description · role · time timeline · team
   imp/il impact and its label · tools · b the "behind the card" story · cs case-study link.
   Reorder this list to reorder the deck; nothing else depends on the order. */
$("#kpPath").setAttribute(
  "d",
  rd(29, 29, 17) +
    rd(0, 0, 9, 0.25) +
    rd(58, 0, 9, 0.25) +
    rd(0, 58, 9, 0.25) +
    rd(58, 58, 9, 0.25),
);
const P = [
  {
    // the first real project (content from Dinesh's DecaHub showcase); the other four are still placeholders
    t: "Decathlon",
    card: "assets/cards/decathlon.webp",
    c: "DecaHub",
    sub: "Gamification Redesign",
    subB: "DecaHub",
    n: "One",
    k: "split",
    banner: "assets/decahub-banner.webp",
    one: "Turning everyday shopping into a more rewarding sports journey through points, challenges and membership perks.",
    snap: [
      ["coins", "50", "Welcome Coins"],
      ["tag", "10", "Points / ₹500"],
      ["crown", "3", "Membership Tiers"],
    ],
    role: "To be added",
    time: "To be added",
    team: "To be added",
    imp: "To be added",
    il: "placeholder",
    tools: [],
    b: {
      p: "To be added.",
      a: "To be added.",
      s: "To be added.",
      d: "To be added.",
    },
  },
  {
    // the second real project: Block, a gym booking app (content from Dinesh's Block showcase)
    t: "Block",
    card: "assets/cards/block.webp",
    c: "Gym booking app",
    sub: "Gym Booking App",
    subB: "Workout Anywhere, Anytime",
    n: "Two",
    k: "gym",
    banner: "assets/block-banner.webp",
    one: "Making fitness more accessible by helping users discover nearby gyms, explore facilities and book workout slots without being tied to one gym.",
    // features rather than numbers: shown as a word with a short line under it
    snapKind: "feat",
    snap: [
      ["pin", "Gym Discovery", "Find nearby gyms"],
      ["clock", "Time Slots", "Flexible booking"],
      ["ticket", "Pay Per Visit", "No fixed membership"],
    ],
    role: "To be added",
    time: "To be added",
    team: "To be added",
    imp: "To be added",
    il: "placeholder",
    tools: [],
    b: {
      p: "To be added.",
      a: "To be added.",
      s: "To be added.",
      d: "To be added.",
    },
  },
  {
    // the third real project: YB Drivers, a driver booking website taken from design to live
    t: "YB Drivers",
    card: "assets/cards/ybd.webp",
    c: "Driver booking site",
    sub: "Driver Booking Website",
    subB: "Design to Live",
    n: "Three",
    k: "drive",
    banner: "assets/ybd-banner.webp",
    one: "Making it easier to book trusted, verified drivers for your own car through a simple website, transparent pricing and WhatsApp booking.",
    snap: [
      ["pages", "22", "Pages", "Designed & shipped"],
      ["bolt", "48h", "Launch", "Sketch to live"],
      ["spark", "0", "Developers", "AI-assisted build"],
    ],
    role: "To be added",
    time: "To be added",
    team: "To be added",
    imp: "To be added",
    il: "placeholder",
    tools: [],
    b: {
      p: "To be added.",
      a: "To be added.",
      s: "To be added.",
      d: "To be added.",
    },
  },
  {
    // the fourth real project: Hireforit, a marketplace for independent creative talent
    t: "Hireforit",
    card: "assets/cards/hireforit.webp",
    c: "Creative talent marketplace",
    sub: "Creative Talent Marketplace",
    subB: "HIFI",
    n: "Four",
    k: "talent",
    banner: "assets/hireforit-banner.webp",
    one: "Bringing independent creative talent online, making it easier for people to discover, connect with and hire skilled creators for their everyday and special occasions.",
    snapKind: "feat",
    snap: [
      ["search", "Discover", "Find local creators"],
      ["frame", "Showcase", "Creator portfolios"],
      ["chat", "Connect", "Direct communication"],
    ],
    role: "To be added",
    time: "To be added",
    team: "To be added",
    imp: "To be added",
    il: "placeholder",
    tools: [],
    b: {
      p: "To be added.",
      a: "To be added.",
      s: "To be added.",
      d: "To be added.",
    },
  },
];
const IX = ["•", "••", "∴", "::", "⁘"];
const DD = [
  `<ellipse cx="24" cy="46" rx="13" ry="4.5"/><path d="M11 46v-6M37 46v-6"/><ellipse cx="24" cy="40" rx="13" ry="4.5"/><path d="M11 40v-6M37 40v-6"/><ellipse cx="24" cy="34" rx="13" ry="4.5"/><path class="acc" d="M34 20q10-14 18 0" stroke-dasharray="2 4"/><circle class="acc" cx="52" cy="22" r="3"/><path d="M14 18l4-6l4 6"/>`,
  `<rect x="6" y="22" width="6" height="20" rx="2"/><rect x="12" y="26" width="4" height="12" rx="1"/><path d="M16 32h24"/><rect x="40" y="26" width="4" height="12" rx="1"/><rect x="44" y="22" width="6" height="20" rx="2"/><path class="acc" d="M46 4a6 6 0 0 1 6 6c0 5-6 10-6 10s-6-5-6-10a6 6 0 0 1 6-6z"/><circle class="acc" cx="46" cy="10" r="1.8"/>`,
  `<circle cx="27" cy="27" r="20"/><circle cx="27" cy="27" r="5"/><path d="M7 27h15M32 27h15M27 32v15"/><circle class="acc" cx="44" cy="49" r="4"/><path class="acc" d="M48 49h9M54 49v4M57 49v3"/>`,
  `<rect x="5" y="17" width="40" height="28" rx="4"/><path d="M15 17l4-6h12l4 6"/><circle cx="25" cy="31" r="8"/><path class="acc" d="M48 4l2 6.5L56.5 12 50 14l-2 6.5-2-6.5-6.5-2 6.5-1.5z"/>`,
  `<circle cx="28" cy="28" r="21"/><circle cx="28" cy="28" r="4"/><circle cx="28" cy="15" r="5"/><circle cx="28" cy="41" r="5"/><circle cx="15" cy="28" r="5"/><circle cx="41" cy="28" r="5"/><path class="acc" d="M28 49h28"/>`,
];
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
// a deck card's face: the project's own card art edge to edge under the shining gold frame.
// (a project without card art falls back to the wine card with its mark in a gold ring)
const face = (i) =>
  P[i].card
    ? `<div class="cf art"><img class="cf-art" src="${P[i].card}" alt="" draggable="false" decoding="async"><i class="cf-frame"></i><span class="sr">${esc(P[i].t)}, ${esc(P[i].c)}</span></div>`
    : `<div class="cf"><i class="cf-frame"></i><span class="ix">${IX[i]}</span><span class="cf-em"><svg class="dd" viewBox="0 0 60 60" aria-hidden="true">${DD[i]}</svg></span><span class="ct">${esc(P[i].t)}</span><span class="cc">${esc(P[i].c)}</span><span class="ix b">${IX[i]}</span></div>`;
function mock(i) {
  const S = "#F3EBDD",
    L = "#d9cdb9",
    I = "#2a2223",
    R = C.crim,
    G = C.gold;
  const bar = (x, y, w, c = L, h = 6) =>
    `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
  const win = (x, y, w, h) =>
    `<rect x="${x + 8}" y="${y + 10}" width="${w}" height="${h}" rx="10" fill="#000" opacity=".35"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${S}"/><path d="M${x},${y + 22}h${w}" stroke="${L}"/><circle cx="${x + 13}" cy="${y + 11}" r="3.6" fill="${R}"/><circle cx="${x + 25}" cy="${y + 11}" r="3.6" fill="${G}"/><circle cx="${x + 37}" cy="${y + 11}" r="3.6" fill="${L}"/>`;
  const ph = (x, y, w, h, rot, inner) =>
    `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"><rect x="${x + 8}" y="${y + 10}" width="${w}" height="${h}" rx="18" fill="#000" opacity=".35"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#141011"/><rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="13" fill="${S}"/><rect x="${x + w / 2 - 14}" y="${y + 10}" width="28" height="5" rx="2.5" fill="#141011"/>${inner(x + 6, y + 6, w - 12)}</g>`;
  let s = `<rect width="800" height="220" fill="${["#3a0f18", "#2a0d14", "#33101a", "#2d0c16", "#3b1019"][i]}"/><rect width="800" height="220" fill="url(#kp)"/><circle cx="${[600, 190, 610, 620, 210][i]}" cy="30" r="160" fill="${R}" opacity=".16"/><circle cx="${[600, 190, 610, 620, 210][i]}" cy="30" r="190" fill="none" stroke="${C.cream}" stroke-opacity=".18" stroke-width="2" stroke-dasharray="0 9" stroke-linecap="round"/>`;
  if (i === 0) {
    s += ph(290, 26, 124, 250, -7, (x, y, w) => {
      let r =
        `<rect x="${x}" y="${y + 18}" width="${w}" height="34" fill="${R}"/>` +
        bar(x + 10, y + 28, 60, "#f6d9a6") +
        bar(x + 10, y + 38, 36, "#f2a0b0", 4);
      for (let k = 0; k < 5; k++) {
        const yy = y + 64 + k * 30;
        r +=
          `<circle cx="${x + 16}" cy="${yy + 6}" r="8" fill="${[R, G, C.wine, "#c9a47a", R][k]}"/>` +
          bar(x + 30, yy, 44, I, 5) +
          bar(x + 30, yy + 9, 30) +
          `<rect x="${x + w - 36}" y="${yy}" width="26" height="12" rx="6" fill="${k % 2 ? C.wine : R}"/>`;
      }
      return r;
    });
    s += ph(
      436,
      14,
      124,
      250,
      6,
      (x, y, w) =>
        bar(x + 12, y + 28, 50, I, 6) +
        `<text x="${x + 12}" y="${y + 76}" font-family="Archivo,sans-serif" font-weight="800" font-size="30" fill="${I}">₹2,480</text>` +
        bar(x + 12, y + 86, 64) +
        `<circle cx="${x + w / 2}" cy="${y + 140}" r="30" fill="none" stroke="${L}" stroke-width="9"/><circle cx="${x + w / 2}" cy="${y + 140}" r="30" fill="none" stroke="${R}" stroke-width="9" stroke-dasharray="120 200" transform="rotate(-90 ${x + w / 2} ${y + 140})"/><rect x="${x + 12}" y="${y + 190}" width="${w - 24}" height="26" rx="13" fill="${R}"/>` +
        bar(x + w / 2 - 24, y + 200, 48, "#f6d9a6", 5),
    );
  }
  if (i === 1) {
    s +=
      win(170, 24, 470, 236) +
      `<rect x="170" y="46" width="94" height="214" fill="#ebe1d1"/>`;
    for (let k = 0; k < 6; k++) {
      const y = 62 + k * 26;
      s +=
        bar(182, y + 3, 40, I, 5) +
        `<rect x="232" y="${y}" width="22" height="12" rx="6" fill="${k % 3 ? R : L}"/><circle cx="${k % 3 ? 248 : 238}" cy="${y + 6}" r="4.5" fill="#fff"/>`;
    }
    s += `<rect x="276" y="58" width="350" height="22" fill="#e4d6c0"/>`;
    for (let c = 0; c < 5; c++) s += bar(286 + c * 70, 66, 40, I, 5);
    for (let r = 0; r < 7; r++) {
      const y = 88 + r * 22;
      s += `<path d="M276,${y + 18}h350" stroke="${L}"/>`;
      for (let c = 0; c < 5; c++)
        s += bar(
          286 + c * 70,
          y + 5,
          24 + ((r * 7 + c * 13) % 28),
          c === 2 ? R : "#bdb09c",
          5,
        );
    }
    s +=
      `<rect x="414" y="56" width="70" height="200" fill="${R}" fill-opacity=".08" stroke="${R}" stroke-width="2"/><rect x="${506 + 6}" y="${100 + 8}" width="128" height="86" rx="8" fill="#000" opacity=".3"/><rect x="506" y="100" width="128" height="86" rx="8" fill="#fff"/>` +
      bar(518, 114, 70, I, 5) +
      bar(518, 128, 96) +
      bar(518, 140, 80) +
      `<rect x="518" y="158" width="60" height="18" rx="9" fill="${R}"/>`;
  }
  if (i === 2) {
    s +=
      win(176, 22, 458, 238) +
      `<rect x="188" y="52" width="290" height="196" rx="6" fill="#1f1819"/>`;
    let k = "";
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 5; c++) {
        const n = Math.abs(r - 2) + Math.abs(c - 2);
        if (n <= 2) {
          const x = 333 + (c - 2) * 30,
            y = 150 + (r - 2) * 30;
          k += `<path d="${rd(x, y, 15)}"/><circle cx="${x}" cy="${y}" r="2" fill="${C.cream}" stroke="none"/>`;
        }
      }
    s += `<g fill="none" stroke="${C.cream}" stroke-width="1.8">${k}<path d="${rd(333, 150, 96, 0.24)}" stroke="${R}"/></g>`;
    for (let q = 0; q < 3; q++) {
      const y = 70 + q * 44;
      s +=
        bar(494, y, 70, I, 5) +
        `<path d="M494,${y + 20}h124" stroke="${L}" stroke-width="4" stroke-linecap="round"/><path d="M494,${y + 20}h${40 + q * 28}" stroke="${R}" stroke-width="4" stroke-linecap="round"/><circle cx="${534 + q * 28}" cy="${y + 20}" r="7" fill="#fff" stroke="${R}" stroke-width="2.5"/>`;
    }
    s +=
      [R, G, C.wine, C.cream]
        .map(
          (c, q) =>
            `<circle cx="${502 + q * 22}" cy="210" r="8" fill="${c}" stroke="${L}"/>`,
        )
        .join("") +
      `<rect x="494" y="228" width="124" height="22" rx="11" fill="${R}"/>`;
  }
  if (i === 3) {
    s += win(160, 24, 480, 236);
    for (let q = 0; q < 3; q++)
      s +=
        `<rect x="${176 + q * 100}" y="58" width="88" height="46" rx="8" fill="#fff"/>` +
        bar(186 + q * 100, 68, 40, "#bdb09c", 5) +
        `<text x="${186 + q * 100}" y="96" font-family="Archivo,sans-serif" font-weight="800" font-size="20" fill="${q === 0 ? R : I}">${["14", "2m", "96%"][q]}</text>`;
    s += `<rect x="176" y="116" width="288" height="128" rx="8" fill="#fff"/>`;
    for (let g = 0; g < 4; g++)
      s += `<path d="M190,${136 + g * 26}h260" stroke="#eee3d2"/>`;
    const pts = [
      [190, 220],
      [222, 206],
      [254, 212],
      [286, 180],
      [318, 188],
      [350, 150],
      [382, 160],
      [414, 132],
      [450, 140],
    ];
    s += `<path d="M${pts.map((p) => p.join(",")).join("L")}L450,236L190,236Z" fill="${R}" opacity=".12"/><path d="M${pts.map((p) => p.join(",")).join("L")}" fill="none" stroke="${R}" stroke-width="3" stroke-linejoin="round"/>`;
    for (let q = 0; q < 5; q++) {
      const y = 58 + q * 38;
      s +=
        `<rect x="478" y="${y}" width="148" height="30" rx="6" fill="#fff"/>` +
        bar(488, y + 8, 70, I, 5) +
        bar(488, y + 18, 50) +
        `<rect x="${588}" y="${y + 9}" width="30" height="12" rx="6" fill="${[R, G, L, R, L][q]}"/>`;
    }
  }
  if (i === 4) {
    s += ph(262, 20, 124, 250, -6, (x, y, w) => {
      let r = bar(x + 10, y + 26, 50, I, 6);
      for (let q = 0; q < 6; q++) {
        const px = x + 10 + (q % 2) * (w / 2 - 4),
          py = y + 42 + Math.floor(q / 2) * 62;
        r += `<rect x="${px}" y="${py}" width="${w / 2 - 14}" height="54" rx="5" fill="${[R, C.wine, G, "#2a2223", R, "#8f5b1c"][q]}"/><circle cx="${px + (w / 2 - 14) / 2}" cy="${py + 22}" r="8" fill="none" stroke="${C.cream}" stroke-opacity=".7" stroke-width="2"/>`;
      }
      return r;
    });
    s += ph(
      410,
      30,
      124,
      250,
      5,
      (x, y, w) =>
        `<rect x="${x}" y="${y + 18}" width="${w}" height="92" fill="${C.wine}"/><circle cx="${x + w / 2}" cy="${y + 64}" r="22" fill="none" stroke="${C.cream}" stroke-width="2.5"/><circle cx="${x + w / 2}" cy="${y + 64}" r="5" fill="${C.cream}"/>` +
        bar(x + 10, y + 122, 70, I, 6) +
        [0, 1, 2, 3, 4]
          .map(
            (q) =>
              `<path d="${spark(x + 16 + q * 16, y + 142, 6)}" fill="${q < 4 ? G : L}"/>`,
          )
          .join("") +
        bar(x + 10, y + 158, w - 20) +
        bar(x + 10, y + 170, w - 40) +
        `<rect x="${x + 10}" y="${y + 190}" width="${w - 20}" height="26" rx="13" fill="${R}"/>`,
    );
  }
  return s;
}
// small line icons for the project snapshot
const SNAP_ICON = {
  coins:
    '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pages:
    '<path d="M8 3h8l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M16 3v4h4M9 12h7M9 16h5"/>',
  bolt: '<path d="M13 2L5 13.5h6L10 22l8-11.5h-6z"/>',
  spark:
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  frame:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',
  chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
  ticket:
    '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
};

// the featured card, front: a portrait showcase with the deck card's proportions.
// Title, the project picture, the idea, a snapshot of numbers, and the way into the case study.
function frontHTML(i) {
  const p = P[i];
  const sub = p.sub
    ? `${esc(p.sub)}${p.subB ? ` — <b>${esc(p.subB)}</b>` : ""}`
    : esc(p.c);
  const pic = p.banner
    ? // the whole picture is always shown (contain); a soft, blurred copy fills any space around it
      `<img class="pic-bg" src="${p.banner}" alt="" aria-hidden="true" decoding="async"><img class="pic-fg" src="${p.banner}" alt="" decoding="async">`
    : `<svg class="mk" viewBox="0 0 800 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${mock(i)}</svg><span class="tag-ph">Picture to be added</span>`;
  const snap = p.snap
    ? `<ul class="snap${p.snapKind === "feat" ? " feat" : ""}">${p.snap.map(([ic, n, l, s2]) => `<li><span class="si"><svg viewBox="0 0 24 24" aria-hidden="true">${SNAP_ICON[ic] || ""}</svg></span><b>${esc(n)}</b><small>${esc(l)}${s2 ? `<span>${esc(s2)}</span>` : ""}</small></li>`).join("")}</ul>`
    : `<p class="snap-ph">Snapshot to be added</p>`;
  return `<div class="th">
  <svg class="th-swirl" viewBox="0 0 300 120" aria-hidden="true"><path d="M40 70C20 40 70 12 130 14s150 18 150 46-70 46-150 44S10 92 46 56C70 34 120 26 170 34"/></svg>
  <header class="th-head"><h3><i class="th-dot"></i>${esc(p.t)}</h3><p class="th-sub">${sub}</p></header>
  <div class="th-pic">${pic}</div>
  <section class="th-idea"><h4>The idea</h4><p>${esc(p.one)}</p></section>
  <section class="th-snap"><h4>Project snapshot</h4>${snap}</section>
  <div class="th-cta"><button class="cta pri" data-cs="Full case study">Read full case study <span aria-hidden="true">→</span></button></div>
  <svg class="th-waves" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 6 }, (_, k) => `<path d="M0 ${30 + k * 5}C80 ${10 + k * 6} 140 ${55 + k * 2} 220 ${32 + k * 5}S340 ${12 + k * 6} 400 ${30 + k * 5}"/>`).join("")}</svg>
 </div>`;
}

// the featured card, back: the facts and the short story behind it
function backHTML(i) {
  // the reverse of the featured card is the project's own deck card, standing on a soft blur of its art;
  // the full story lives behind "Read full case study" on the front
  const p = P[i];
  return `<div class="cv">${face(i)}</div><div class="bk bk-card">${
    p.card ? `<img class="bk-bg" src="${p.card}" alt="" aria-hidden="true" decoding="async">` : ""
  }<div class="bk-art">${face(i)}</div></div>`;
}

/* the deck's emblem: a kolam lattice, a rotated grid of linked loops (no playing-card suits anywhere) */
const EMBLEM = (() => {
  let g = "";
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      g += `<rect x="${32 + c * 12}" y="${32 + r * 12}" width="12" height="12" rx="2.5"/>`;
  for (const [x, y] of [
    [50, 26],
    [74, 50],
    [50, 74],
    [26, 50],
  ])
    g += `<circle cx="${x}" cy="${y}" r="6"/>`;
  return `<svg class="emb" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(45 50 50)" fill="none" stroke="currentColor" stroke-width="2.4">${g}</g><circle cx="50" cy="50" r="2.6" fill="currentColor"/></svg>`;
})();

/* the back of every card: wine with flowing crimson lines, a gold frame and the emblem in a gold ring */
const CARD_BACK = `<div class="cb"><i class="cf-frame"></i><span class="cb-ring">${EMBLEM}</span><i class="cb-dot t"></i><i class="cb-dot b"></i></div>`;

/* the deck box: a real 3D box built from its faces, with a hinged lid (sized and moved by works.js) */
const BOX_HTML = `<div class="bx" id="box" aria-hidden="true">
  <div class="bx-f bx-back"><i class="bx-gold"></i>${EMBLEM}</div>
  <div class="bx-f bx-bot"></div>
  <div class="bx-f bx-in"></div>
  <div class="bx-f bx-l"><i class="bx-gold"></i><span class="bx-dk">DK.</span><span class="bx-spine">Project Deck</span></div>
  <div class="bx-f bx-r"><i class="bx-gold"></i><span class="bx-spine">A collection of 4 builds</span></div>
  <div class="bx-f bx-front"><i class="bx-gold"></i><i class="bx-notch"></i><div class="bx-label">${EMBLEM}<b class="bx-title">Project<br>Deck</b><span class="bx-sub">A collection of<br>4 builds</span><i class="bx-pip"></i></div></div>
  <div class="bx-lid" id="boxLid">
    <div class="bx-f lid-top"><i class="bx-gold"></i>${EMBLEM}</div>
    <div class="bx-f lid-under"><svg viewBox="0 0 100 40" preserveAspectRatio="none"><g stroke="#F2B84B" stroke-opacity=".55" stroke-width=".6">${Array.from(
      { length: 13 },
      (_, k) => {
        const a = Math.PI * (k / 12);
        return `<path d="M50 32L${(50 - Math.cos(a) * 44).toFixed(1)} ${(32 - Math.sin(a) * 26).toFixed(1)}"/>`;
      },
    ).join(
      "",
    )}</g><path d="M38 32a12 12 0 0 1 24 0" fill="none" stroke="#F2B84B" stroke-width="1"/></svg></div>
    <div class="bx-f lid-front"><i class="bx-gold"></i></div>
    <div class="bx-f lid-back"></div>
    <div class="bx-f lid-l"><i class="bx-gold"></i></div>
    <div class="bx-f lid-r"><i class="bx-gold"></i></div>
  </div>
</div>`;
