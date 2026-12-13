/* PLAYGROUND: the latest experiments from Dinesh's playground site, shown as cards.

   The list comes from the playground's own experiments.json, which its build publishes beside the
   site, so a new experiment appears here on its own. Newest first by date, at most ten.
   Until the list arrives (or if it cannot load, as in a preview), a built-in copy is shown.
   Each card opens its experiment page in a new tab, as does "Explore the full playground".

   The cards follow the playground's own: an object resting on a plinth, its shape set by the
   experiment's preview settings, with the title and category showing on hover (always on touch). */
(() => {
  const HOME = "https://dineshsankaran04-eng.github.io/Dinesh-Playground/";
  const FEED = HOME + "experiments.json";
  const MAX = 10;

  // the built-in copy: the same fields as experiments.json, with a local thumbnail for offline use
  const BUILT_IN = [
    {
      slug: "name-in-3d",
      title: "Name in 3D",
      category: "3D Interaction",
      date: "2026-12-13",
      thumbnail: {
        src: "assets/playground/name-in-3d.webp",
        width: 1200,
        height: 800,
        alt: "The name DINESH in cream letters on a dark stage, each letter opening into a small 3D room",
      },
      preview: { containerRatio: 0.9, scale: 0.88 },
      path: "explorations/name-in-3d",
      local: true,
    },
    {
      slug: "interactive-peek-logo",
      title: "Interactive Peek Logo",
      category: "Logo Animation",
      date: "2026-12-06",
      thumbnail: {
        src: "assets/playground/interactive-peek-logo.webp",
        width: 1088,
        height: 726,
        alt: "A hand-inked tear in a dark screen with Dinesh peeking through",
      },
      preview: { containerRatio: 0.9, scale: 0.86 },
      path: "explorations/interactive-peek-logo",
      local: true,
    },
  ];

  const grid = document.getElementById("pgGrid"),
    count = document.getElementById("pgCount");
  if (!grid) return;

  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const clamp01 = (n, d) => Math.min(1, Math.max(0.05, Number.isFinite(+n) ? +n : d));
  const ratioOf = (e) => {
    const r = +e.preview?.containerRatio;
    return r > 0.2 && r < 5 ? r : 0.9;
  };

  // newest first; experiments added later in the list win a tie on the same day
  function latest(list) {
    return list
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => e && e.slug && e.title && e.thumbnail?.src)
      .sort((a, b) => String(b.e.date || "").localeCompare(String(a.e.date || "")) || b.i - a.i)
      .slice(0, MAX)
      .map(({ e }) => e);
  }

  const thumbSrc = (e) => (e.local ? e.thumbnail.src : HOME + String(e.thumbnail.src).replace(/^\//, ""));
  const pageHref = (e) => HOME + (e.path || `explorations/${e.slug}`);

  function card(e) {
    const p = e.preview || {};
    const bleed = ["bottom", "right"].includes(p.bleed) ? p.bleed : "none";
    const style = [
      `--card-ratio:${ratioOf(e)}`,
      `--preview-scale:${clamp01(p.scale, 0.7)}`,
      `--preview-max-h:${clamp01(p.maxHeight, 1)}`,
    ].join(";");
    const t = e.thumbnail;
    return `<article class="pg-card" style="${style}"><a class="pg-card__link" href="${esc(pageHref(e))}" target="_blank" rel="noopener" data-bleed="${bleed}"><img class="pg-card__preview" src="${esc(thumbSrc(e))}" width="${+t.width || 800}" height="${+t.height || 600}" alt="${esc(t.alt)}" loading="lazy" decoding="async" draggable="false"><span class="pg-card__meta"><span class="pg-card__title">${esc(e.title)}</span><span class="pg-card__cat">${esc(e.category)}</span></span></a></article>`;
  }

  // columns from the board's own width, then shortest-column masonry (card heights are known from their ratio)
  const columnsFor = (w) => (w >= 1140 ? 4 : w >= 720 ? 3 : w >= 330 ? 2 : 1);
  let items = [],
    cols = 0;
  function render(force) {
    const n = columnsFor(grid.clientWidth || innerWidth); // a lone card keeps its usual size
    if (!force && n === cols) return;
    cols = n;
    const stacks = Array.from({ length: n }, () => []),
      heights = new Array(n).fill(0);
    items.forEach((e) => {
      let c = 0;
      for (let k = 1; k < n; k++) if (heights[k] < heights[c] - 1e-6) c = k;
      stacks[c].push(card(e));
      heights[c] += 1 / ratioOf(e);
    });
    grid.style.setProperty("--pg-cols", n);
    grid.innerHTML = stacks.map((s) => `<div class="pg-col">${s.join("")}</div>`).join("");
    count.textContent = `(${String(items.length).padStart(2, "0")})`;
  }
  function show(list) {
    items = latest(list);
    render(true);
  }

  show(BUILT_IN);
  new ResizeObserver(() => render(false)).observe(grid);

  fetch(FEED, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((feed) => {
      if (Array.isArray(feed?.experiments) && feed.experiments.length) show(feed.experiments);
    })
    .catch(() => {
      /* no list (offline, or a preview that cannot reach the site): the built-in copy stays */
    });
})();
