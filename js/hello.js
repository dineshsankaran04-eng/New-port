/* ==========================================================================
   Say hello: the footer's little typewriter opens a full one. What is typed
   prints on its paper; Send tears the paper off and flies it into the logo,
   then a toast says it went.

   Delivery: set data-endpoint on #tw to a form endpoint (Formspree, a worker,
   …) and the note is POSTed there as JSON { message }. Empty: nothing leaves
   the page yet.
   ========================================================================== */
(() => {
  const tw = document.getElementById("tw");
  if (!tw) return;
  const $ = (s, r = document) => r.querySelector(s);
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wrap = $("#twWrap"),
    stage = $("#twStage"),
    paper = $("#twPaper"),
    typed = $("#twTyped"),
    textIn = $("#twText"),
    input = $("#twInput"),
    send = $("#twSend"),
    count = $("#twCount"),
    toast = $("#sentToast"),
    field = $("#helloInput"),
    email = $("#twEmail"),
    trap = $("#twSite"),
    ask = $("#twAsk"),
    go = $("#twGo"),
    skip = $("#twSkip"),
    view = $("#twView");
  let openedAt = 0;
  const MAX = +input.maxLength || 600;

  // the picture's geometry (see css: .tw-paper)
  const IMG = { w: 880, h: 810 },
    H0 = 286, // the paper's height when it just shows the picture's own paper
    UP = 0.953, // how far the paper's top climbs (in picture px) per px it grows
    PAD = 80 + 18; // hidden below the roller + a margin at the top
  let scale = 1,
    maxH = H0,
    opener = null,
    busy = false;

  /* ---------- the 3D machine (js/typewriter3d.js); the picture above is the fallback ---------- */
  let tw3 = null,
    tried = false;
  function machine() {
    if (tried) return tw3;
    tried = true;
    try {
      tw3 = window.TW3D && window.TW3D.create(wrap);
    } catch (e) {
      console.warn("typewriter:", e);
      tw3 = null;
    }
    if (tw3) {
      tw.classList.add("is-3d");
      tw3.onKey = (ch) => {
        if (busy) return;
        const v = (input.value + ch).slice(0, MAX);
        if (v === input.value) return;
        input.value = v;
        input.dispatchEvent(new Event("input"));
      };
      tw3.canvas.addEventListener("pointerdown", (e) => {
        input.focus({ preventScroll: true });
        const r = tw3.canvas.getBoundingClientRect();
        if (tw3.press(e.clientX - r.left, e.clientY - r.top)) e.preventDefault();
      });
      if (view) {
        view.hidden = false;
        const syncV = () => view.setAttribute("aria-pressed", String(tw3.zoomed));
        view.addEventListener("click", () => {
          tw3.zoom(!tw3.zoomed);
          syncV();
          input.focus({ preventScroll: true });
        });
        tw3.syncView = syncV;
      }
      const snd = $("#twSound");
      if (snd) {
        snd.hidden = false;
        const sync = () => snd.setAttribute("aria-pressed", String(tw3.soundOn));
        sync();
        snd.addEventListener("click", () => {
          tw3.soundOn = !tw3.soundOn;
          sync();
          input.focus({ preventScroll: true });
        });
      }
    }
    return tw3;
  }

  /* ---------- layout: the machine at the bottom of the space, the paper free to grow above ---------- */
  function layout() {
    const nav = document.querySelector(".nav");
    if (nav) tw.style.setProperty("--nav-h", nav.getBoundingClientRect().height + "px");
    const W = wrap.clientWidth,
      H = wrap.clientHeight;
    if (!W || !H) return;
    if (tw3) {
      tw3.resize(W, H);
      return;
    }
    // the machine takes at most ~70% of the height, leaving room for the paper to rise
    scale = Math.min((W * 0.98) / IMG.w, (H * 0.8) / IMG.h, 1);
    const x = (W - IMG.w * scale) / 2,
      y = H - IMG.h * scale;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    // a readable size on screen, whatever the scale
    paper.style.setProperty("--fs", Math.max(20, 13 / scale).toFixed(2) + "px");
    // how tall the paper may grow before it reaches the top of the space
    const room = y / scale + 15 - 6 / scale;
    maxH = Math.max(H0, H0 + room / UP);
    fit();
  }

  /* ---------- the paper: the note, a slightly uneven strike per letter ---------- */
  const jit = (i) => {
    const a = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
    return a - Math.floor(a);
  };
  let shown = "";
  function render(v) {
    const esc = (c) => (c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c);
    let html = "";
    for (let i = 0; i < v.length; i++) {
      const c = v[i];
      if (c === "\n" || c === " ") {
        html += c;
        continue;
      }
      const j = ((jit(i) - 0.5) * 0.06).toFixed(3),
        o = (0.82 + jit(i + 99) * 0.18).toFixed(2),
        isNew = i >= shown.length || v[i] !== shown[i];
      html += `<i${isNew && v.length > shown.length ? ' class="new"' : ""} style="--j:${j}em;--o:${o}">${esc(c)}</i>`;
    }
    typed.innerHTML = html;
    shown = v;
    paper.classList.toggle("has-text", v.length > 0);
    count.textContent = `${v.length} / ${MAX}`;
    fit();
  }
  // grow the paper with the note (it feeds up out of the roller); past the top, old lines roll off
  function fit() {
    const need = textIn.offsetHeight + PAD;
    paper.style.setProperty("--ph", Math.min(maxH, Math.max(H0, need)).toFixed(1) + "px");
  }

  let strikeT = 0;
  let lastOk = "",
    zoomT = 0;
  input.addEventListener("input", () => {
    if (busy) return;
    if (tw3) {
      // the page holds so many lines: past that, the extra is not taken
      if (!tw3.fits(input.value)) input.value = lastOk;
      lastOk = input.value;
      tw3.setText(input.value);
      count.textContent = `${input.value.length} / ${MAX}`;
      return;
    }
    render(input.value);
    if (!rm) {
      stage.classList.add("strike");
      clearTimeout(strikeT);
      strikeT = setTimeout(() => stage.classList.remove("strike"), 70);
    }
  });
  // keep the caret at the end: the paper shows the note as typed, start to end
  const toEnd = () => {
    const n = input.value.length;
    input.setSelectionRange(n, n);
  };
  input.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) e.preventDefault();
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      doSend();
    }
  });
  input.addEventListener("select", toEnd);
  input.addEventListener("pointerup", toEnd);

  /* ---------- open / close ---------- */
  function open(seed = "") {
    if (busy || !tw.hidden) return;
    opener = document.activeElement;
    openedAt = performance.now();
    tw.hidden = false;
    tw.classList.remove("sent");
    input.value = (input.value + seed).slice(0, MAX);
    machine();
    if (tw3) {
      layout();
      tw3.open();
      tw3.zoom(false);
      tw3.setText(input.value);
      // the whole machine first; then in close, on the paper, ready to type
      clearTimeout(zoomT);
      zoomT = setTimeout(() => {
        if (!tw.hidden && !busy) {
          tw3.zoom(true);
          tw3.syncView && tw3.syncView();
        }
      }, 900);
      lastOk = input.value;
      count.textContent = `${input.value.length} / ${MAX}`;
      if (!rm)
        tw3.canvas.animate(
          [
            { opacity: 0, translate: "0 40px" },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      requestAnimationFrame(() => tw.classList.add("open"));
      input.focus({ preventScroll: true });
      toEnd();
      return;
    }
    shown = "";
    render(input.value);
    layout();
    // the paper feeds up out of the roller
    if (!rm) {
      paper.style.transition = "none";
      paper.style.setProperty("--ph", "70px");
      paper.offsetHeight;
      paper.style.transition = "";
      requestAnimationFrame(() => {
        tw.classList.add("open");
        paper.style.transition = "height 0.7s cubic-bezier(0.3, 0.7, 0.2, 1) 0.15s";
        fit();
        setTimeout(() => (paper.style.transition = ""), 900);
      });
      stage.animate(
        [
          { opacity: 0, translate: "0 40px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 550, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    } else tw.classList.add("open");
    input.focus({ preventScroll: true });
    toEnd();
  }
  function close(restore = true) {
    if (tw.hidden) return;
    tw.classList.remove("open");
    if (ask && !ask.hidden) hideAsk(false);
    clearTimeout(zoomT);
    const done = () => {
      if (tw3) tw3.close();
      tw.hidden = true;
      tw.classList.remove("sent");
      if (restore && opener && opener.focus) opener.focus({ preventScroll: true });
    };
    rm ? done() : setTimeout(done, 280);
  }
  document.querySelectorAll("[data-hello]").forEach((b) => b.addEventListener("click", () => open()));
  if (field) {
    field.addEventListener("click", () => {
      const v = field.value;
      field.value = "";
      open(v);
    });
    // typing straight into the footer field carries on in the typewriter
    field.addEventListener("input", () => {
      const v = field.value;
      field.value = "";
      open(v);
    });
    field.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        open();
      }
    });
  }
  tw.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => !busy && close()));
  stage.addEventListener("pointerdown", () => input.focus({ preventScroll: true }));
  wrap.addEventListener("pointerdown", (e) => {
    if (e.target === wrap) input.focus({ preventScroll: true });
  });
  addEventListener("keydown", (e) => {
    if (tw.hidden) return;
    if (e.key === "Escape" && !busy) {
      if (ask && !ask.hidden) hideAsk();
      else close();
    }
    // keep focus inside the dialog
    if (e.key === "Tab") {
      const f = (ask && !ask.hidden ? [email, skip, go, $(".tw-close", tw)] : [input, view, $("#twSound"), send, $(".tw-close", tw)]).filter((x) => x && !x.hidden);
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });
  // the page's own wheel and swipe handling stays out of it
  ["wheel", "touchstart", "touchmove"].forEach((t) => tw.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", () => !busy && close(false)));
  addEventListener("resize", () => !tw.hidden && layout());
  // phones: when the keyboard opens, keep the dialog (and the Send button) in the part of the screen still visible
  const vv = window.visualViewport;
  if (vv) {
    const fitVV = () => {
      if (tw.hidden) return;
      const small = vv.height < innerHeight - 80;
      tw.style.height = small ? vv.height + "px" : "";
      tw.style.top = small ? vv.offsetTop + "px" : "";
      tw.style.bottom = small ? "auto" : "";
      layout();
    };
    vv.addEventListener("resize", fitVV);
    vv.addEventListener("scroll", fitVV);
  }

  /* ---------- send: tear, fly to the logo, toast ---------- */
  function torn(w, h, y) {
    // a ragged line across the paper at y (in the paper's own px), the rest kept above it
    const pts = [`0 0`, `${w}px 0`];
    let x = w,
      i = 0;
    while (x > 0) {
      const dy = (jit(i * 7 + 3) - 0.5) * 9 + (i % 2 ? 3 : -3);
      pts.push(`${x.toFixed(1)}px ${(y + dy).toFixed(1)}px`);
      x -= 6 + jit(i * 3 + 1) * 8;
      i++;
    }
    pts.push(`0 ${y}px`);
    return `polygon(${pts.join(",")})`;
  }

  // the note goes to the Google Sheet's web app (data-endpoint on #tw), as plain text so the browser
  // sends it straight away. "Sent" is only shown when the script answers that the row was saved.
  async function deliver(note) {
    const url = tw.dataset.endpoint;
    if (!url) return true;
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(note),
      });
      const j = await r.json();
      if (j && j.ok === true) return true;
      console.warn("Say hello: the sheet did not save the note:", j && j.error);
      return false;
    } catch (e) {
      console.warn("Say hello: no answer from the sheet's script:", e);
      return false;
    }
  }
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  let toastT = 0;
  function say(title, sub, ok = true) {
    toast.innerHTML = `<span class="sent-toast-ic">${
      ok
        ? '<svg viewBox="0 0 24 24"><path d="M3.5 11.2 20.5 4l-6.2 16-3.1-6.9z"/><path d="m11.2 13.1 4.4-4.4"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01"/></svg>'
    }</span><span>${title}${sub ? `<small>${sub}</small>` : ""}</span>`;
    toast.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove("is-on"), 3600);
  }

  function showAsk() {
    ask.hidden = false;
    tw.classList.add("asking");
    requestAnimationFrame(() => ask.classList.add("on"));
    setTimeout(() => email.focus({ preventScroll: true }), 60);
  }
  function hideAsk(back = true) {
    ask.classList.remove("on");
    tw.classList.remove("asking");
    ask.hidden = true;
    email.closest(".tw-from").classList.remove("bad");
    if (back) input.focus({ preventScroll: true });
  }
  async function doSend(confirmed = false) {
    if (busy) return;
    const message = input.value.trim();
    if (!message) {
      paper.classList.remove("shake");
      paper.offsetWidth;
      paper.classList.add("shake");
      if (tw3) tw3.canvas.animate([{ translate: "0 0" }, { translate: "-6px 0" }, { translate: "5px 0" }, { translate: "0 0" }], { duration: 360 });
      input.focus({ preventScroll: true });
      return;
    }
    // first, the optional reply address
    if (!confirmed && ask) {
      showAsk();
      return;
    }
    // the reply address is optional, but if given it has to look like one
    const from = email ? email.value.trim() : "";
    if (from && !EMAIL_RE.test(from)) {
      email.closest(".tw-from").classList.remove("bad");
      email.offsetWidth;
      email.closest(".tw-from").classList.add("bad");
      email.focus({ preventScroll: true });
      return;
    }
    if (ask && !ask.hidden) hideAsk(false);
    busy = true;
    send.disabled = true;
    const payload = {
      message,
      email: from,
      website: trap ? trap.value : "", // the bot trap: people never see this field
      elapsed: Math.round(performance.now() - openedAt),
      page: location.href,
      ua: navigator.userAgent,
    };
    // a bot (it filled the hidden field): play along, send nothing
    const sending = payload.website ? Promise.resolve(true) : deliver(payload);
    lastNote = message;
    const logo = document.querySelector(".nav .logo") || document.querySelector(".logo");

    if (rm) {
      const ok = await sending;
      finish(ok);
      return;
    }

    if (tw3) {
      await send3d(logo);
      finish(await sending);
      return;
    }

    // a copy of the paper, outside the dialog, torn just above the roller
    const ph = parseFloat(paper.style.getPropertyValue("--ph")) || H0;
    const S = stage.getBoundingClientRect();
    const fly = document.createElement("div"),
      inner = document.createElement("div"),
      note = paper.cloneNode(true);
    fly.className = "tw-fly";
    inner.className = "tw-fly-in";
    note.removeAttribute("id");
    note.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    note.querySelectorAll("i.new").forEach((n) => n.classList.remove("new"));
    note.style.clipPath = torn(300, ph, ph - 74);
    inner.style.transform = `scale(${scale})`;
    inner.append(note);
    fly.append(inner);
    document.body.append(fly);
    // the note's middle (of the part torn off) becomes the point it flies by
    const R = note.getBoundingClientRect();
    const cx = R.left + R.width * 0.55,
      cy = R.top + R.height * 0.38;
    fly.style.transform = `translate(${cx}px, ${cy}px)`;
    inner.style.left = S.left - cx + "px";
    inner.style.top = S.top - cy + "px";
    paper.style.visibility = "hidden";

    // 1. the tug: torn off, up along the paper's own plane
    await note.animate(
      [
        { translate: "0 0", rotate: "0deg" },
        { translate: "6px -14px", rotate: "-1deg", offset: 0.4 },
        { translate: "16px -40px", rotate: "-3deg" },
      ],
      { duration: 380, easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "forwards" },
    ).finished;

    // 2. the flight: an arc up and over to the logo, shrinking into it
    tw.classList.add("sent");
    const L = logo ? logo.getBoundingClientRect() : { left: 24, top: 20, width: 60, height: 30 };
    const tx = L.left + L.width * 0.32,
      ty = L.top + L.height * 0.5;
    const dx = tx - cx,
      dy = ty - cy;
    await fly.animate(
      [
        { transform: `translate(${cx}px, ${cy}px) rotate(0deg) scale(1)`, opacity: 1 },
        {
          transform: `translate(${cx + dx * 0.3}px, ${cy + dy * 0.45 - 70}px) rotate(-14deg) scale(0.62)`,
          opacity: 1,
          offset: 0.42,
        },
        { transform: `translate(${tx}px, ${ty}px) rotate(-32deg) scale(0.05)`, opacity: 0.35 },
      ],
      { duration: 1000, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "forwards" },
    ).finished;
    fly.remove();
    if (logo) {
      logo.classList.remove("got-mail");
      logo.offsetWidth;
      logo.classList.add("got-mail");
      setTimeout(() => logo.classList.remove("got-mail"), 700);
    }
    finish(await sending);
  }
  send.addEventListener("click", () => doSend());
  if (go) go.addEventListener("click", () => doSend(true));
  if (skip)
    skip.addEventListener("click", () => {
      email.value = "";
      doSend(true);
    });
  if (email) {
    email.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        doSend(true);
      }
    });
    email.addEventListener("input", () => email.closest(".tw-from").classList.remove("bad"));
  }

  // the square (w x h) onto any four points: a CSS matrix3d (Heckbert)
  function quadMatrix(w, h, q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
    const dx1 = x1 - x2,
      dx2 = x3 - x2,
      dy1 = y1 - y2,
      dy2 = y3 - y2,
      sx = x0 - x1 + x2 - x3,
      sy = y0 - y1 + y2 - y3;
    let g = 0,
      hh = 0;
    if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) {
      const d = dx1 * dy2 - dx2 * dy1;
      g = (sx * dy2 - dx2 * sy) / d;
      hh = (dx1 * sy - sx * dy1) / d;
    }
    const a = x1 - x0 + g * x1,
      b = x3 - x0 + hh * x3,
      d = y1 - y0 + g * y1,
      e = y3 - y0 + hh * y3;
    return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
  }

  async function send3d(logo) {
    const { canvas: note, quad: q } = await tw3.tear();
    const w = note.width,
      h = note.height;
    const fly = document.createElement("div"),
      inner = document.createElement("div");
    fly.className = "tw-fly";
    inner.className = "tw-fly-in3";
    note.className = "tw-note";
    Object.assign(note.style, { width: w + "px", height: h + "px", transform: quadMatrix(w, h, q), clipPath: torn(w, h + 6, h - 2) });
    inner.append(note);
    fly.append(inner);
    document.body.append(fly);
    const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4,
      cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
    fly.style.transform = `translate(${cx}px, ${cy}px)`;
    inner.style.left = -cx + "px";
    inner.style.top = -cy + "px";
    // 1. the tug: the note comes away from the machine
    await inner.animate(
      [
        { translate: "0 0", rotate: "0deg" },
        { translate: "4px -12px", rotate: "-1deg", offset: 0.4 },
        { translate: "10px -34px", rotate: "-2.5deg" },
      ],
      { duration: 380, easing: "cubic-bezier(0.3, 0, 0.3, 1)", fill: "forwards" },
    ).finished;
    // 2. the flight to the logo
    tw.classList.add("sent");
    const L = logo ? logo.getBoundingClientRect() : { left: 24, top: 20, width: 60, height: 30 };
    const tx = L.left + L.width * 0.32,
      ty = L.top + L.height * 0.5,
      dx = tx - cx,
      dy = ty - cy;
    // it lifts, turns over a little in the air, and sails up into the logo
    await fly.animate(
      [
        { transform: `translate(${cx}px, ${cy}px) perspective(900px) rotateX(0deg) rotateY(0deg) rotate(0deg) scale(1)`, opacity: 1 },
        {
          transform: `translate(${cx + dx * 0.12}px, ${cy + dy * 0.18 - 40}px) perspective(900px) rotateX(18deg) rotateY(-16deg) rotate(-6deg) scale(0.86)`,
          opacity: 1,
          offset: 0.25,
        },
        {
          transform: `translate(${cx + dx * 0.45}px, ${cy + dy * 0.55 - 80}px) perspective(900px) rotateX(28deg) rotateY(-34deg) rotate(-16deg) scale(0.5)`,
          opacity: 1,
          offset: 0.6,
        },
        { transform: `translate(${tx}px, ${ty}px) perspective(900px) rotateX(40deg) rotateY(-55deg) rotate(-30deg) scale(0.04)`, opacity: 0.3 },
      ],
      { duration: 1150, easing: "cubic-bezier(0.42, 0, 0.22, 1)", fill: "forwards" },
    ).finished;
    fly.remove();
    if (logo) {
      logo.classList.remove("got-mail");
      logo.offsetWidth;
      logo.classList.add("got-mail");
      setTimeout(() => logo.classList.remove("got-mail"), 700);
    }
    tw3.close();
    tw3.reset(true);
  }

  let lastNote = "";
  function finish(ok) {
    // a fresh sheet for next time (if it failed, the words come back so nothing is lost)
    input.value = ok ? "" : lastNote;
    if (ok && email) email.value = "";
    lastOk = "";
    shown = "";
    render("");
    paper.style.visibility = "";
    if (tw3) {
      tw3.close();
      tw3.reset(true);
    }
    tw.hidden = true;
    tw.classList.remove("open", "sent");
    busy = false;
    send.disabled = false;
    if (opener && opener.focus) opener.focus({ preventScroll: true });
    if (ok) say("Message sent", "Thanks for saying hello. I'll get back to you soon.");
    else say("That didn't go through", "Your note is still in the typewriter. Please try again.", false);
  }

  // the footer's little typewriter: a still of the real one, once the footer comes near
  const thumb = document.querySelector(".hello-tw img");
  if (thumb && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((x) => x.isIntersecting)) return;
        io.disconnect();
        const run = () => {
          const m = machine();
          if (!m) return;
          try {
            const url = m.snapshot(480, 400);
            const img = new Image();
            img.onload = () => {
              // trim the empty space around it
              const c = document.createElement("canvas");
              c.width = img.width;
              c.height = img.height;
              const x = c.getContext("2d");
              x.drawImage(img, 0, 0);
              const d = x.getImageData(0, 0, c.width, c.height).data;
              let l = c.width,
                t = c.height,
                r = 0,
                b = 0;
              for (let yy = 0; yy < c.height; yy++)
                for (let xx = 0; xx < c.width; xx++)
                  if (d[(yy * c.width + xx) * 4 + 3] > 12) {
                    if (xx < l) l = xx;
                    if (xx > r) r = xx;
                    if (yy < t) t = yy;
                    if (yy > b) b = yy;
                  }
              if (r <= l || b <= t) return;
              const o = document.createElement("canvas");
              o.width = r - l + 1;
              o.height = b - t + 1;
              o.getContext("2d").drawImage(c, l, t, o.width, o.height, 0, 0, o.width, o.height);
              thumb.src = o.toDataURL("image/png");
              thumb.width = o.width;
              thumb.height = o.height;
            };
            img.src = url;
          } catch (e) {
            console.warn("typewriter thumb:", e);
          }
        };
        (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => (document.fonts ? document.fonts.ready.then(run) : run()));
      },
      { rootMargin: "600px" },
    );
    io.observe(thumb);
  }

  window.Hello = { open, close };
})();
