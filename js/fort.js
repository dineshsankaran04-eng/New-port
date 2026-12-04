/* the hero: the walk down the fort path into the works room, driven by a single gesture */
/* ---------- the fort path: a canvas of arched gateways leading to a lit door ---------- */
const stage = $('#stage'),
  hero = $('#hero'),
  cv = $('#cv'),
  ctx = cv.getContext('2d'),
  heroUI = $('#heroUI');
const room = $('#room'),
  pool = $('#pool'),
  wkHead = $('#wkHead'),
  hand = $('#hand'),
  fly = $('#fly'),
  hint = $('#hint');
const bases = $$('.card.base'),
  lws = $$('.lw'),
  letters = $$('.name .l'),
  navWorks = $$('a[data-go="works"]');
let FD = { dx: 0, dy: 0 },
  W0 = 1,
  H0 = 1,
  DPR = 1,
  FL = 500,
  HZ = 300;
pool.style.setProperty('--py', '80%');
const ARCH = [10, 16, 22, 28, 34, 40, 46],
  GZ = 52,
  AW = 4.8,
  AH = 7.2,
  AS = 4.6,
  FW = 3.1,
  FH = 8.4;
seed = 7;
const MOTES = Array.from({ length: 44 }, () => ({
  x: (rnd() - 0.5) * 4.4,
  y: -rnd() * 5.2,
  z: 42 + rnd() * 9.5,
  v: 0.1 + rnd() * 0.22,
  ph: rnd() * 6.28,
}));
const cam = { x: 0, y: -1.7, z: 0 };
let glowK = 1;
const CR = (a) => `rgba(246,217,166,${a.toFixed(3)})`;
function prj(x, y, z) {
  const s = FL / (z - cam.z);
  return [W0 / 2 + (x - cam.x) * s, HZ + (y - cam.y) * s];
}
function seg3(x1, y1, z1, x2, y2, z2) {
  const n = cam.z + 0.4;
  if (z1 < n && z2 < n) return null;
  if (z1 < n) {
    const t = (n - z1) / (z2 - z1);
    x1 += (x2 - x1) * t;
    y1 += (y2 - y1) * t;
    z1 = n;
  }
  if (z2 < n) {
    const t = (n - z2) / (z1 - z2);
    x2 += (x1 - x2) * t;
    y2 += (y1 - y2) * t;
    z2 = n;
  }
  return [prj(x1, y1, z1), prj(x2, y2, z2)];
}
function ln(c, x1, y1, z1, x2, y2, z2) {
  const q = seg3(x1, y1, z1, x2, y2, z2);
  if (!q) return;
  c.moveTo(q[0][0], q[0][1]);
  c.lineTo(q[1][0], q[1][1]);
}
function archP(c, w, h, spr) {
  const x0 = -w / 2,
    x1 = w / 2,
    k = -h + (h - spr) * 0.35;
  c.moveTo(x0, 0);
  c.lineTo(x0, -spr);
  c.quadraticCurveTo(x0, k, 0, -h);
  c.quadraticCurveTo(x1, k, x1, -spr);
  c.lineTo(x1, 0);
}
function onion(c, x, yb, w, h) {
  c.moveTo(x - w / 2, yb);
  c.bezierCurveTo(x - w * 0.64, yb - h * 0.45, x - w * 0.1, yb - h * 0.78, x, yb - h);
  c.bezierCurveTo(x + w * 0.1, yb - h * 0.78, x + w * 0.64, yb - h * 0.45, x + w / 2, yb);
  c.moveTo(x, yb - h);
  c.lineTo(x, yb - h - 0.35);
}
function world(c, z) {
  const s = FL / (z - cam.z);
  c.setTransform(DPR * s, 0, 0, DPR * s, DPR * (W0 / 2 - cam.x * s), DPR * (HZ - cam.y * s));
  return s;
}
function draw(t) {
  const c = ctx,
    W = W0,
    H = H0;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.setLineDash([]);
  c.fillStyle = '#161314';
  c.fillRect(0, 0, W, H);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // light spilling down the path
  {
    const a = prj(-1.2, 0, GZ),
      b = prj(1.2, 0, GZ),
      zz = Math.max(cam.z + 0.5, GZ - 16),
      d = prj(3, 0, zz),
      e = prj(-3, 0, zz);
    const g = c.createLinearGradient(0, a[1], 0, d[1]);
    g.addColorStop(0, `rgba(242,184,75,${Math.min(0.22, 0.11 * glowK).toFixed(3)})`);
    g.addColorStop(1, 'rgba(242,184,75,0)');
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.lineTo(e[0], e[1]);
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  // walls, floor joints, the crimson path
  const zN = Math.max(cam.z + 0.5, 4);
  c.lineWidth = 1;
  c.strokeStyle = CR(0.2);
  c.beginPath();
  for (const x of [-FW, FW]) {
    ln(c, x, 0, zN, x, 0, GZ);
    ln(c, x, -FH, zN, x, -FH, GZ);
  }
  c.stroke();
  c.setLineDash([1, 7]);
  c.strokeStyle = CR(0.22);
  c.beginPath();
  for (const x of [-FW, FW]) ln(c, x, -AS, zN, x, -AS, GZ);
  c.stroke();
  c.setLineDash([]);
  for (let z = Math.ceil((cam.z + 1) / 2) * 2; z < GZ; z += 2) {
    const d = z - cam.z,
      a = 0.17 * clamp(1.2 - d / 52) * clamp((d - 0.8) / 3);
    if (a <= 0.01) continue;
    c.strokeStyle = CR(a);
    c.beginPath();
    ln(c, -FW, 0, z, FW, 0, z);
    c.stroke();
  }
  c.strokeStyle = 'rgba(217,20,58,.75)';
  c.lineWidth = 1.4;
  c.beginPath();
  ln(c, -0.9, 0, zN, -0.9, 0, GZ);
  ln(c, 0.9, 0, zN, 0.9, 0, GZ);
  c.stroke();
  // the gate
  {
    const s = world(c, GZ),
      lw = 1.15 / s;
    c.globalCompositeOperation = 'lighter';
    const hg = c.createRadialGradient(0, -2.2, 0, 0, -2.2, 11);
    hg.addColorStop(0, `rgba(242,184,75,${(0.2 * glowK).toFixed(3)})`);
    hg.addColorStop(1, 'rgba(242,184,75,0)');
    c.fillStyle = hg;
    c.fillRect(-24, -22, 48, 30);
    c.globalCompositeOperation = 'source-over';
    {
      const fg = c.createRadialGradient(0, -2, 0.4, 0, -3, 10);
      fg.addColorStop(0, 'rgba(128,62,44,1)');
      fg.addColorStop(0.5, 'rgba(92,44,40,1)');
      fg.addColorStop(1, 'rgba(52,28,30,1)');
      c.fillStyle = fg;
      c.beginPath();
      c.rect(-6, -11, 12, 11);
      archP(c, 2.4, 4.3, 2.8);
      c.closePath();
      c.fill('evenodd');
    }
    c.lineWidth = lw;
    c.strokeStyle = CR(0.42);
    c.beginPath();
    c.rect(-6, -11, 12, 11);
    for (let x = -6; x < 6; x += 0.8) {
      c.moveTo(x, -11);
      c.lineTo(x, -11.45);
      c.lineTo(x + 0.4, -11.45);
      c.lineTo(x + 0.4, -11);
    }
    c.rect(-1.9, -12.6, 3.8, 1.6);
    onion(c, 0, -12.6, 1.9, 2.1);
    onion(c, -4.8, -11.45, 1.3, 1.5);
    onion(c, 4.8, -11.45, 1.3, 1.5);
    for (const x of [-3.7, 3.7]) {
      c.save();
      c.translate(x, -5);
      archP(c, 0.9, 2.1, 1.4);
      c.restore();
    }
    c.moveTo(-6, -9.6);
    c.lineTo(6, -9.6);
    c.stroke();
    c.strokeStyle = 'rgba(217,20,58,.85)';
    c.beginPath();
    archP(c, 3.5, 5.5, 3.6);
    c.stroke();
    const dg = c.createRadialGradient(0, -1, 0, 0, -1.4, 4.4);
    dg.addColorStop(0, '#fff6dc');
    dg.addColorStop(0.45, '#F2B84B');
    dg.addColorStop(1, '#a8651c');
    c.fillStyle = dg;
    c.beginPath();
    archP(c, 2.4, 4.3, 2.8);
    c.closePath();
    c.fill();
    c.strokeStyle = CR(0.75);
    c.beginPath();
    archP(c, 2.4, 4.3, 2.8);
    c.stroke();
  }
  // dust in the light
  if (!rm) {
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.fillStyle = '#F2B84B';
    for (const m of MOTES) {
      const d = m.z - cam.z;
      if (d < 0.6) continue;
      const yy = -((-m.y + t * m.v) % 5.2),
        xx = m.x + Math.sin(t * 0.5 + m.ph) * 0.18,
        q = prj(xx, yy, m.z),
        a = 0.55 * glowK * clamp((d - 0.6) / 2) * clamp(1 - Math.abs(yy + 2.6) / 2.8);
      if (a <= 0.02) continue;
      c.globalAlpha = Math.min(1, a);
      c.beginPath();
      c.arc(q[0], q[1], Math.max(0.8, (FL / d) * 0.022), 0, 6.283);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  // arch gateways, far to near
  for (let i = ARCH.length - 1; i >= 0; i--) {
    const z = ARCH[i],
      d = z - cam.z;
    if (d < 0.35) continue;
    const a = 0.62 * clamp(1.18 - d / 56) * clamp((d - 0.6) / 3.2);
    if (a <= 0.01) continue;
    const s = world(c, z);
    {
      const k = clamp((d - 8) / 40),
        fa = clamp((d - 0.6) / 3.2),
        b = [lerp(30, 138, k), lerp(14, 40, k), lerp(16, 30, k)],
        lit = 1 + 0.16 * glowK;
      const g = c.createRadialGradient(0, -1.6, 0.3, 0, -3, 10.5);
      g.addColorStop(
        0,
        `rgba(${Math.round(b[0] * 1.22 * lit)},${Math.round(b[1] * 1.18 * lit)},${Math.round(b[2] * 1.08)},${fa.toFixed(3)})`,
      );
      g.addColorStop(0.55, `rgba(${Math.round(b[0])},${Math.round(b[1])},${Math.round(b[2])},${fa.toFixed(3)})`);
      g.addColorStop(
        1,
        `rgba(${Math.round(b[0] * 0.6)},${Math.round(b[1] * 0.6)},${Math.round(b[2] * 0.7)},${fa.toFixed(3)})`,
      );
      c.fillStyle = g;
      c.beginPath();
      c.rect(-FW, -FH, FW * 2, FH);
      archP(c, AW, AH, AS);
      c.closePath();
      c.fill('evenodd');
      const rim = c.createLinearGradient(0, 0, 0, -AH);
      rim.addColorStop(0, `rgba(242,184,75,${(0.28 * fa * k * glowK).toFixed(3)})`);
      rim.addColorStop(1, 'rgba(242,184,75,0)');
      c.strokeStyle = rim;
      c.lineWidth = 3 / s;
      c.beginPath();
      archP(c, AW - 0.08, AH - 0.06, AS);
      c.stroke();
    }
    const AC = (() => {
      const k = clamp((d - 6) / 34),
        r = Math.round(lerp(236, 250, k)),
        g = Math.round(lerp(184, 118, k)),
        bb = Math.round(lerp(112, 62, k)),
        al = Math.min(1, a * 1.45);
      return `rgba(${r},${g},${bb},${al.toFixed(3)})`;
    })();
    c.lineWidth = 1.25 / s;
    c.strokeStyle = AC;
    c.beginPath();
    c.rect(-FW, -FH, FW * 2, FH);
    archP(c, AW + 0.8, AH + 0.45, AS);
    archP(c, AW, AH, AS);
    for (const x of [-1, 1]) {
      c.moveTo((x * AW) / 2, -AS);
      c.lineTo(x * (AW / 2 + 0.4), -AS);
      c.moveTo(x * (FW - 0.85) + 0.3, -FH + 1.15);
      c.arc(x * (FW - 0.85), -FH + 1.15, 0.3, 0, 6.283);
    }
    c.moveTo(0, -FH);
    c.lineTo(0, -FH - 0.55);
    c.stroke();
    c.setLineDash([0.001, 0.26]);
    c.lineWidth = 2.4 / s;
    c.beginPath();
    c.moveTo(-FW + 0.2, -FH + 0.35);
    c.lineTo(FW - 0.2, -FH + 0.35);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = AC;
    c.beginPath();
    c.arc(0, -FH - 0.62, 0.09, 0, 6.283);
    c.fill();
  }
}

/* ---------- the river: wave layers in both bottom corners ---------- */
const rvDark = $('#rvDark'),
  NW = 5,
  WD = [0.2, 0.4, 0.6, 0.8, 1],
  WEND = [0.71, 0.66, 0.6, 0.54, 0.47],
  WY = [120, 200, 275, 345, 410],
  WDX = [0.45, 0.75, 1.05, 1.4, 1.8],
  WLS = [],
  cornL = $('#cornL'),
  cornR = $('#cornR');
function waveSVG(i, side) {
  const sh = ['#7c1b27', '#661622', '#50111c', '#3b0d15', '#290a0e'][i],
    ln = ['#c0384a', '#a52e3e', '#892634', '#6c1e2a', '#511820'][i];
  const y0 = WY[i],
    y1 = [425, 452, 478, 500, 522][i],
    A = [17, 15, 13, 11, 9][i],
    ph = i * 1.7 + side * 0.9;
  const Y = (x) =>
    lerp(y0, y1, Math.pow(Math.max(0, x) / 900, 0.8)) + A * Math.sin(x / 58 + ph) + 5 * Math.sin(x / 21 + ph * 2);
  let top = '';
  for (let x = -900; x <= 960; x += 10) top += (x === -900 ? 'M' : 'L') + x + ',' + f(Y(x));
  const id = `wc${side}${i}`;
  let lines = '';
  for (let k = 1; k <= 9; k++) {
    let d = '';
    for (let x = -900; x <= 960; x += 12)
      d += (x === -900 ? 'M' : 'L') + x + ',' + f(Y(x) + k * 13 + Math.sin(x / 40 + k) * 2.2);
    lines += `<path d="${d}"/>`;
  }
  let curls = '';
  if (i < 4) {
    seed = 31 + i * 5 + side * 11;
    for (const cx of [
      [120, 560],
      [300, 640],
      [60, 440],
      [200, 700],
    ][i]) {
      const cy = Y(cx) - 4,
        R = [14, 12, 10, 9][i];
      for (const [ox, oy, r] of [
        [-1.3, 0.3, 1],
        [0, -0.45, 1.3],
        [1.3, 0.25, 0.95],
      ]) {
        const X = cx + ox * R,
          Yc = cy + oy * R,
          rr = r * R;
        curls += `<circle cx="${f(X)}" cy="${f(Yc)}" r="${f(rr)}" fill="${sh}" stroke="${ln}" stroke-width="1.6"/><path d="${spiral(X, Yc, rr * 0.78, 1.25, rnd() < 0.5 ? 1 : -1)}" fill="none" stroke="#F2B84B" stroke-opacity=".3" stroke-width="1.3" stroke-linecap="round"/>`;
      }
    }
  }
  return `<defs><clipPath id="${id}"><path d="${top}L960,600L-900,600Z"/></clipPath></defs><path d="${top}L960,600L-900,600Z" fill="${sh}"/><g clip-path="url(#${id})" fill="none" stroke="${ln}" stroke-width="1.5">${lines}</g><path d="${top}" fill="none" stroke="#F2B84B" stroke-opacity="${[0.5, 0.44, 0.38, 0.32, 0.26][i]}" stroke-width="1.6"/>${curls}`;
}
[$('#cornL'), $('#cornR')].forEach((el, side) => {
  for (let i = 0; i < NW; i++) {
    const w = document.createElement('div');
    w.className = 'wl';
    w.innerHTML = `<svg viewBox="0 0 900 520" preserveAspectRatio="none" style="--sd:${7 - i * 0.8}s;--sx:${-(i + 1) * 6}px;--sy:${2 + i}px;animation-delay:${-i * 1.1 - side * 0.7}s">${waveSVG(i, side)}</svg>`;
    el.appendChild(w);
    WLS.push({ el: w, d: WD[i], i });
  }
});

/* ---------- render ---------- */
let mx = 0,
  my = 0,
  tmx = 0,
  tmy = 0;
function render(p, t) {
  const W = W0,
    H = H0;
  const walk = rm ? 0 : io(seg(p, 0.03, 0.8));
  cam.z = lerp(0, 51.1, walk);
  const amb = rm ? 0 : 1 - walk;
  cam.x = mx * 0.9 * (1 - walk) + Math.sin(t * 0.25) * 0.07 * amb;
  cam.y = -1.7 + my * 0.35 * (1 - walk) + Math.sin(t * 0.33) * 0.035 * amb;
  glowK = (1 + 0.08 * Math.sin(t * 1.3) * amb) * (1 + 1.4 * seg(p, 0.45, 0.8));
  if (p < 0.84 || rm) draw(t);
  // the river: five bands on each side, each flowing toward the centre and sinking into the dark at its own pace.
  // nearer bands move faster, travel further and swell slightly; the farthest drifts slowest and slips out just as the doorway turns gold (p .7).
  const cw = cornL.clientWidth,
    ch = cornL.clientHeight;
  WLS.forEach(({ el, d, i }) => {
    const u = rm ? 0 : seg(p, 0.03, WEND[i]),
      s = u * 0.8 + u * u * 0.2;
    const dx = s * cw * WDX[i],
      dy = s * ch * ((520 - WY[i] + 50) / 520);
    el.style.transform = `translate3d(${f(mx * d * d * 60 * (1 - u) + dx)}px,${f(my * d * d * 22 * (1 - u) + dy)}px,0) scale(${f(1 + s * d * 0.18)})`;
  });
  cornL.style.opacity = cornR.style.opacity = rvDark.style.opacity = f(1 - seg(p, 0.69, 0.72));
  hero.style.visibility = !rm && p > 0.82 ? 'hidden' : 'visible';
  if (rm) hero.style.opacity = f(1 - seg(p, 0.3, 0.5));
  const nt = seg(p, 0, 0.14);
  heroUI.style.opacity = f(1 - nt);
  heroUI.style.visibility = p > 0.16 ? 'hidden' : 'visible';
  heroUI.style.transform = rm ? '' : `translateY(${f(-nt * 60)}px) scale(${f(1 - nt * 0.06)})`;
  lws.forEach((el, i) => {
    el.style.transform = rm ? '' : `translateX(${f((i - 2.5) * nt * H * 0.05)}px)`;
  });
  hint.style.opacity = f(1 - seg(p, 0, 0.05));
  if (p > 0.84) room.classList.add('lit');
  else if (p < 0.8) room.classList.remove('lit');
  const wh = io(seg(p, rm ? 0.6 : 0.87, rm ? 0.7 : 0.94));
  wkHead.style.opacity = f(wh);
  wkHead.style.transform = `translateY(${f((1 - wh) * 26)}px)`;
  bases.forEach((c, i) => {
    const tt = eout(seg(p, (rm ? 0.6 : 0.88) + i * 0.012, (rm ? 0.7 : 0.95) + i * 0.012));
    c.style.opacity = f(tt);
    c.style.setProperty('--y', f((1 - tt) * 130) + 'px');
  });
  const q = seg(p, 0.895, 0.985);
  fly.classList.toggle('landed', q >= 1);
  if (rm) {
    fly.style.opacity = f(seg(p, 0.6, 0.7));
    fly.style.transform = 'translateY(calc(-14px + var(--hy,0px)))';
  } else if (q <= 0) fly.style.opacity = 0;
  else if (q >= 1) {
    fly.style.opacity = 1;
    fly.style.transform = 'translateY(calc(-14px + var(--hy,0px)))';
  } else {
    const e = eout(q),
      xx = FD.dx * (1 - e) - Math.sin(Math.PI * q) * W * 0.08,
      yy = FD.dy * (1 - e) - Math.sin(Math.PI * q) * 40 - 14 * e;
    fly.style.opacity = 1;
    fly.style.transform = `translate(${f(xx)}px,${f(yy)}px) rotate(${f((1 - e) * -540)}deg) scale(${f(0.25 + 0.75 * e)})`;
  }
  navWorks.forEach((a) => a.classList.toggle('on', p > 0.88));
  hand.style.visibility = rm || p > 0.84 ? 'visible' : 'hidden';
  if (p < 0.95 && openI >= 0) closeDeck(true);
}

/* ---------- loop: one gesture plays the whole walk ---------- */
let cur = 0,
  raf = 0,
  anim = null;
function goTo(target) {
  if (anim || cur === target) return;
  if (target < cur && openI >= 0) closeDeck(true);
  anim = { from: cur, to: target, dur: rm ? 350 : target > cur ? 3300 : 1800, t0: performance.now() };
  hint.style.display = '';
  kick();
}
function tick(ts) {
  raf = 0;
  const t = ts / 1000;
  if (anim) {
    const k = clamp((ts - anim.t0) / anim.dur);
    cur = lerp(anim.from, anim.to, k);
    if (k >= 1) {
      cur = anim.to;
      anim = null;
    }
  }
  mx += (tmx - mx) * 0.06;
  my += (tmy - my) * 0.06;
  render(cur, t);
  if (anim || (!rm && !document.hidden && cur < 0.84)) kick();
}
function kick() {
  if (!raf) raf = requestAnimationFrame(tick);
}
function layout() {
  W0 = stage.clientWidth;
  H0 = stage.clientHeight;
  DPR = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W0 * DPR);
  cv.height = Math.round(H0 * DPR);
  const port = W0 / H0 < 0.9;
  FL = H0 * (port ? 0.6 : 0.68);
  HZ = H0 * (port ? 0.38 : 0.42);
  const sr = stage.getBoundingClientRect(),
    hr = hand.getBoundingClientRect();
  FD.dx = W0 / 2 - (hr.left + hr.width / 2 - sr.left);
  FD.dy = H0 * 0.42 - (hr.top + hr.height / 2 - sr.top - 14);
  render(cur, performance.now() / 1000);
  kick();
}
const ro = new ResizeObserver(layout);
// scroll, swipe, keys and the mouse drive the walk; bound once every script has loaded
const atWorks = () => cur > 0.98 && !anim,
  atHero = () => cur < 0.02 && !anim;
function bindWalk() {
  document.addEventListener('visibilitychange', kick);
  if (!rm)
    addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        tmx = (e.clientX / innerWidth) * 2 - 1;
        tmy = (e.clientY / innerHeight) * 2 - 1;
        kick();
      },
      { passive: true },
    );
  addEventListener(
    'wheel',
    (e) => {
      if (!mnav.hidden) return;
      if (anim) {
        e.preventDefault();
        return;
      }
      if (atHero() && e.deltaY > 2) {
        e.preventDefault();
        goTo(1);
      } else if (atWorks() && e.deltaY < -2 && scrollY <= 0 && openI < 0 && !e.target.closest('.deck')) {
        e.preventDefault();
        goTo(0);
      }
    },
    { passive: false },
  );
  {
    let y0 = null;
    addEventListener(
      'touchstart',
      (e) => {
        y0 = e.touches[0].clientY;
      },
      { passive: true },
    );
    addEventListener(
      'touchmove',
      (e) => {
        if (y0 === null || !mnav.hidden) return;
        if (anim) {
          e.preventDefault();
          return;
        }
        const dy = y0 - e.touches[0].clientY;
        if (atHero() && dy > 24) {
          e.preventDefault();
          y0 = null;
          goTo(1);
        } else if (atWorks() && dy < -36 && scrollY <= 0 && openI < 0 && !e.target.closest('.deck,.hand')) {
          e.preventDefault();
          y0 = null;
          goTo(0);
        }
      },
      { passive: false },
    );
    addEventListener(
      'touchend',
      () => {
        y0 = null;
      },
      { passive: true },
    );
  }
  addEventListener('keydown', (e) => {
    if (!mnav.hidden || e.target.closest('button,a,input,textarea')) return;
    if (atHero() && ['ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      goTo(1);
    } else if (atWorks() && openI < 0 && ['ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      goTo(0);
    }
  });
}
