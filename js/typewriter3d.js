/* ==========================================================================
   The 3D typewriter for "Say hello": one WebGL2 canvas, a portable typewriter
   built from code (crimson enamel, brass, steel, cream keys) and lit like a
   small studio shot. It types for real: the key goes down, its typebar swings
   up out of the basket and strikes the paper, the carriage steps along, the
   bell rings near the margin, Enter throws the return lever and the platen
   rolls the paper up a line.

   window.TW3D.create(host) → machine | null (no WebGL2)
     machine.setText(str)   follow the field: types new letters, backspaces
     machine.open() / close()
     machine.tear()         rolls the paper out and hands back { canvas, quad }
                            (the note, and its four corners on screen)
     machine.reset()        a fresh sheet
     machine.snapshot(w,h)  a still of the machine (the footer thumbnail)
   ========================================================================== */
(() => {
  /* ---------------- small math ---------------- */
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
  };
  const M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) {
      const o = new Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++) {
          let s = 0;
          for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
          o[c * 4 + r] = s;
        }
      return o;
    },
    T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    Rx(a) {
      const c = Math.cos(a),
        s = Math.sin(a);
      return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
    },
    Ry(a) {
      const c = Math.cos(a),
        s = Math.sin(a);
      return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
    },
    Rz(a) {
      const c = Math.cos(a),
        s = Math.sin(a);
      return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    },
    // rotation by angle a around a unit axis
    R(ax, a) {
      const [x, y, z] = ax,
        c = Math.cos(a),
        s = Math.sin(a),
        t = 1 - c;
      return [
        t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0,
        t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0,
        t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0,
        0, 0, 0, 1,
      ];
    },
    // a basis: columns x, y, z
    B: (x, y, z) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, 0, 0, 0, 1],
    persp(f, asp, n, fa) {
      const t = 1 / Math.tan(f / 2);
      return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, (2 * fa * n) / (n - fa), 0];
    },
    ortho(l, r, b, t, n, f) {
      return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1];
    },
    look(eye, at, up) {
      const z = V.norm(V.sub(eye, at)),
        x = V.norm(V.cross(up, z)),
        y = V.cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, eye), -V.dot(y, eye), -V.dot(z, eye), 1];
    },
    xf(m, p) {
      const [x, y, z] = p;
      return [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
        m[3] * x + m[7] * y + m[11] * z + m[15],
      ];
    },
    nm: (m) => [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]],
  };
  const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => (x = clamp(x)) * x * (3 - 2 * x);
  const outBack = (x) => {
    x = clamp(x);
    const c = 1.9;
    return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
  };

  /* ---------------- geometry (all return {p,n,u,i}) ---------------- */
  const pack = (P, N, U, I) => ({ p: new Float32Array(P), n: new Float32Array(N), u: U ? new Float32Array(U) : null, i: new Uint32Array(I) });
  function rbox(w, h, d, r, seg = 6) {
    const P = [],
      N = [],
      I = [],
      H = [w / 2, h / 2, d / 2];
    r = Math.min(r, ...H) * 0.999;
    const dist = (t) => {
      const x = t * 2 - 1;
      return Math.sign(x) * (1 - Math.pow(1 - Math.abs(x), 1.7));
    };
    for (const [ua, va, na] of [
      [0, 1, 2],
      [1, 2, 0],
      [2, 0, 1],
    ])
      for (const sg of [1, -1]) {
        const base = P.length / 3;
        for (let j = 0; j <= seg; j++)
          for (let k = 0; k <= seg; k++) {
            const q = [0, 0, 0];
            q[ua] = dist(k / seg) * H[ua];
            q[va] = dist(j / seg) * H[va];
            q[na] = sg * H[na];
            const inn = q.map((x, a) => Math.max(-(H[a] - r), Math.min(H[a] - r, x)));
            let nn = [q[0] - inn[0], q[1] - inn[1], q[2] - inn[2]];
            const L = Math.hypot(...nn);
            if (L < 1e-9) {
              nn = [0, 0, 0];
              nn[na] = sg;
            } else nn = nn.map((x) => x / L);
            P.push(inn[0] + nn[0] * r, inn[1] + nn[1] * r, inn[2] + nn[2] * r);
            N.push(...nn);
          }
        for (let j = 0; j < seg; j++)
          for (let k = 0; k < seg; k++) {
            const a = base + j * (seg + 1) + k;
            if (sg > 0) I.push(a, a + 1, a + seg + 2, a, a + seg + 2, a + seg + 1);
            else I.push(a, a + seg + 2, a + 1, a, a + seg + 1, a + seg + 2);
          }
      }
    return pack(P, N, null, I);
  }
  // a surface of revolution around y; prof = [[r, y], ...] from bottom centre to top centre
  function lathe(prof, seg = 32) {
    const P = [],
      N = [],
      I = [],
      m = prof.length;
    for (let i = 0; i < m; i++) {
      const p = prof[i],
        pa = prof[Math.max(0, i - 1)],
        pb = prof[Math.min(m - 1, i + 1)];
      const tr = pb[0] - pa[0],
        ty = pb[1] - pa[1],
        L = Math.hypot(tr, ty) || 1;
      const nr = ty / L,
        ny = -tr / L;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        P.push(p[0] * c, p[1], p[0] * s);
        N.push(nr * c, ny, nr * s);
      }
    }
    for (let i = 0; i < m - 1; i++)
      for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j,
          b = a + seg + 1;
        I.push(a, b, a + 1, a + 1, b, b + 1);
      }
    return pack(P, N, null, I);
  }
  // a rounded cylinder along y from 0 to h
  const cyl = (r, h, f = 0.003, seg = 28) =>
    lathe(
      [
        [0, 0],
        [r - f, 0],
        [r, f],
        [r, h - f],
        [r - f, h],
        [0, h],
      ],
      seg,
    );
  // a flat disc facing +y with uv (for key legends), plus a short wall
  function disc(r, h, seg = 36) {
    const P = [0, h, 0],
      N = [0, 1, 0],
      U = [0.5, 0.5],
      I = [];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      P.push(x, h, z);
      N.push(0, 1, 0);
      U.push(x / (2 * r) + 0.5, z / (2 * r) + 0.5);
    }
    for (let j = 1; j <= seg; j++) I.push(0, j + 1, j);
    const b = P.length / 3;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      P.push(c * r, h, s * r, c * r, 0, s * r);
      N.push(c, 0, s, c, 0, s);
      U.push(0, 0, 0, 0);
    }
    for (let j = 0; j < seg; j++) {
      const a = b + j * 2;
      I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    return pack(P, N, U, I);
  }
  // a quad in the xy plane facing +z, uv top-left (0,0)
  const quad = (w, h) =>
    pack([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 1, 1, 1, 0, 0, 0], [0, 1, 2, 0, 2, 3]);
  // a thin torus arc (the typebar segment) around y, radius R, tube t, from angle a0 to a1 (around the front, +z)
  function arcTube(R, t, a0, a1, seg = 48, sides = 10) {
    const P = [],
      N = [],
      I = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + ((a1 - a0) * i) / seg,
        c = [Math.sin(a), 0, Math.cos(a)];
      for (let j = 0; j <= sides; j++) {
        const b = (j / sides) * Math.PI * 2,
          n = V.add(V.mul(c, Math.cos(b)), [0, Math.sin(b), 0]);
        P.push(c[0] * R + n[0] * t, n[1] * t, c[2] * R + n[2] * t);
        N.push(...n);
      }
    }
    for (let i = 0; i < seg; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j,
          b = a + sides + 1;
        I.push(a, b, a + 1, a + 1, b, b + 1);
      }
    return pack(P, N, null, I);
  }

  // a mesh being built; each triangle is turned to face the way its vertices' normals point
  function mesh() {
    const P = [],
      N = [],
      U = [],
      I = [];
    return {
      v(p, n, u) {
        P.push(p[0], p[1], p[2]);
        N.push(n[0], n[1], n[2]);
        U.push(u ? u[0] : 0, u ? u[1] : 0);
        return P.length / 3 - 1;
      },
      t(a, b, c) {
        const g = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
        const f = V.cross(V.sub(g(b), g(a)), V.sub(g(c), g(a)));
        const n = [N[a * 3] + N[b * 3] + N[c * 3], N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]];
        if (V.dot(f, n) < 0) I.push(a, c, b);
        else I.push(a, b, c);
      },
      done: (uv) => pack(P, N, uv ? U : null, I),
    };
  }
  const area2 = (Q) => {
    let a = 0;
    for (let i = 0; i < Q.length; i++) {
      const p = Q[i],
        q = Q[(i + 1) % Q.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  };
  // round every corner of an outline (a radius per corner, or one for all)
  function rounded(Q, r, n = 7) {
    const out = [];
    for (let i = 0; i < Q.length; i++) {
      const p = Q[i],
        a = Q[(i - 1 + Q.length) % Q.length],
        b = Q[(i + 1) % Q.length];
      const ri = Array.isArray(r) ? r[i] : r;
      const da = [a[0] - p[0], a[1] - p[1]],
        db = [b[0] - p[0], b[1] - p[1]];
      const la = Math.hypot(...da),
        lb = Math.hypot(...db);
      const t = Math.min(ri || 0, la * 0.48, lb * 0.48);
      if (t < 1e-5) {
        out.push(p);
        continue;
      }
      const s0 = [p[0] + (da[0] / la) * t, p[1] + (da[1] / la) * t],
        s1 = [p[0] + (db[0] / lb) * t, p[1] + (db[1] / lb) * t];
      for (let k = 0; k <= n; k++) {
        const q = k / n,
          w0 = (1 - q) * (1 - q),
          w1 = 2 * q * (1 - q),
          w2 = q * q;
        const pt = [w0 * s0[0] + w1 * p[0] + w2 * s1[0], w0 * s0[1] + w1 * p[1] + w2 * s1[1]];
        const l = out[out.length - 1];
        if (!l || Math.hypot(l[0] - pt[0], l[1] - pt[1]) > 1e-5) out.push(pt);
      }
    }
    return out;
  }
  // ear clipping, for a simple counter-clockwise outline
  function earcut(Q) {
    const idx = Q.map((_, i) => i),
      tris = [];
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inTri = (p, a, b, c) => cr(a, b, p) >= -1e-12 && cr(b, c, p) >= -1e-12 && cr(c, a, p) >= -1e-12;
    let guard = 0;
    while (idx.length > 3 && guard++ < 20000) {
      let cut = false;
      for (let i = 0; i < idx.length; i++) {
        const ia = idx[(i - 1 + idx.length) % idx.length],
          ib = idx[i],
          ic = idx[(i + 1) % idx.length];
        if (cr(Q[ia], Q[ib], Q[ic]) <= 1e-12) continue;
        let ok = true;
        for (const j of idx) {
          if (j === ia || j === ib || j === ic) continue;
          if (inTri(Q[j], Q[ia], Q[ib], Q[ic])) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        tris.push(ia, ib, ic);
        idx.splice(i, 1);
        cut = true;
        break;
      }
      if (!cut) break;
    }
    if (idx.length === 3) tris.push(...idx);
    return tris;
  }
  // a side outline (z, y) pushed out along x from x0 to x1, every edge rounded over with radius b
  function extrude(prof, x0, x1, b, steps = 6) {
    const Q = area2(prof) < 0 ? prof.slice().reverse() : prof;
    const n = Q.length;
    const nrm = Q.map((p, i) => {
      const a = Q[(i - 1 + n) % n],
        c = Q[(i + 1) % n];
      const e1 = [p[0] - a[0], p[1] - a[1]],
        e2 = [c[0] - p[0], c[1] - p[1]];
      const l1 = Math.hypot(...e1) || 1,
        l2 = Math.hypot(...e2) || 1;
      const n1 = [e1[1] / l1, -e1[0] / l1],
        n2 = [e2[1] / l2, -e2[0] / l2];
      let m = [n1[0] + n2[0], n1[1] + n2[1]];
      const lm = Math.hypot(...m) || 1;
      m = [m[0] / lm, m[1] / lm];
      return { m, k: 1 / Math.max(0.4, m[0] * n1[0] + m[1] * n1[1]) };
    });
    const ring = (d) => Q.map((p, i) => [p[0] - nrm[i].m[0] * d * nrm[i].k, p[1] - nrm[i].m[1] * d * nrm[i].k]);
    const g = mesh(),
      rings = [];
    const ringAt = (x, d, nx, ct) => {
      const R = ring(d);
      rings.push(R.map((q, i) => g.v([x, q[1], q[0]], V.norm([nx, nrm[i].m[1] * ct, nrm[i].m[0] * ct]))));
    };
    for (let k = steps; k >= 0; k--) {
      const th = ((k / steps) * Math.PI) / 2;
      ringAt(x0 + b - b * Math.sin(th), b * (1 - Math.cos(th)), -Math.sin(th), Math.cos(th));
    }
    for (let k = 0; k <= steps; k++) {
      const th = ((k / steps) * Math.PI) / 2;
      ringAt(x1 - b + b * Math.sin(th), b * (1 - Math.cos(th)), Math.sin(th), Math.cos(th));
    }
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < n; i++) {
        const a = rings[r][i],
          b2 = rings[r][(i + 1) % n],
          c = rings[r + 1][i],
          d = rings[r + 1][(i + 1) % n];
        g.t(a, b2, d);
        g.t(a, d, c);
      }
    const inner = ring(b),
      tris = earcut(inner);
    for (const [x, nx] of [
      [x0, -1],
      [x1, 1],
    ]) {
      const ids = inner.map((q) => g.v([x, q[1], q[0]], [nx, 0, 0]));
      for (let i = 0; i < tris.length; i += 3) g.t(ids[tris[i]], ids[tris[i + 1]], ids[tris[i + 2]]);
    }
    return g.done(false);
  }
  // a key top: a shallow dish (uv across it, for the legend) on a short wall
  function dish(r, h, depth, rings = 6, seg = 40) {
    const g = mesh(),
      R = [];
    for (let i = 0; i <= rings; i++) {
      const rr = (r * i) / rings,
        y = h - depth * (1 - (i / rings) ** 2),
        sl = (depth * 2 * rr) / (r * r);
      const row = [];
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2,
          c = Math.cos(a),
          sn = Math.sin(a);
        row.push(g.v([c * rr, y, sn * rr], V.norm([-c * sl, 1, -sn * sl]), [(c * rr) / (2 * r) + 0.5, (sn * rr) / (2 * r) + 0.5]));
      }
      R.push(row);
    }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        g.t(R[i][j], R[i + 1][j], R[i + 1][j + 1]);
        g.t(R[i][j], R[i + 1][j + 1], R[i][j + 1]);
      }
    const top = [],
      bot = [];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2,
        c = Math.cos(a),
        sn = Math.sin(a);
      top.push(g.v([c * r, h, sn * r], [c, 0, sn]));
      bot.push(g.v([c * r, 0, sn * r], [c, 0, sn]));
    }
    for (let j = 0; j < seg; j++) {
      g.t(top[j], bot[j], bot[j + 1]);
      g.t(top[j], bot[j + 1], top[j + 1]);
    }
    return g.done(true);
  }

  /* ---------------- the machine's dimensions ---------------- */
  const PLATEN = { y: 0.33, z: -0.2, r: 0.045, len: 0.86 };
  const PR = 0.0465; // the paper's radius around the platen
  const PHI0 = (-80 * Math.PI) / 180, // where the sheet comes up from under the platen
    PHIW = (20 * Math.PI) / 180, // where it leaves the platen
    PHIP = (8 * Math.PI) / 180; // the printing point
  const S_W = PR * (PHIW - PHI0),
    S_P = PR * (PHIP - PHI0),
    S_CUT = S_W + 0.028; // where the note is torn off, just above the paper bail
  const PAGE = { w: 0.6, mx: 0.06, top: 0.3, lh: 0.046, lines: 30 };
  // letters per line: fewer, larger letters on a phone, so the note stays readable on a small screen
  let COLS = 26,
    PITCH = (PAGE.w - PAGE.mx * 2) / COLS,
    FS = PITCH / 0.6; // font size: a monospace glyph is ~0.6em wide
  function setCols(n) {
    COLS = n;
    PITCH = (PAGE.w - PAGE.mx * 2) / COLS;
    FS = PITCH / 0.6;
    PAGE.lh = FS * 1.5;
    PAGE.h = PAGE.top + PAGE.lines * PAGE.lh + 0.08;
  }
  PAGE.h = PAGE.top + PAGE.lines * PAGE.lh + 0.08;
  const PPU = 1024 / PAGE.w; // canvas px per world unit
  const sTopFor = (line) => S_P + PAGE.top + line * PAGE.lh - FS * 0.32;
  // a point on the sheet at distance s along it (carriage-local y, z)
  function paperAt(s) {
    if (s <= S_W) {
      const f = PHI0 + s / PR;
      return [PLATEN.y + PR * Math.sin(f), PLATEN.z + PR * Math.cos(f), Math.sin(f), Math.cos(f)];
    }
    const d = s - S_W;
    return [PLATEN.y + PR * Math.sin(PHIW) + Math.cos(PHIW) * d, PLATEN.z + PR * Math.cos(PHIW) - Math.sin(PHIW) * d, Math.sin(PHIW), Math.cos(PHIW)];
  }
  function paperStrip() {
    const P = [],
      N = [],
      U = [],
      I = [];
    let ss = [];
    for (let i = 0; i <= 26; i++) ss.push((S_W * i) / 26);
    for (let i = 1; i <= 40; i++) ss.push(S_W + (1.6 * i) / 40);
    // fine rows where the sheet is torn
    ss.push(S_CUT - 0.012, S_CUT - 0.006, S_CUT, S_CUT + 0.006, S_CUT + 0.014, S_CUT + 0.026);
    ss = [...new Set(ss.map((x) => +x.toFixed(5)))].sort((a, b) => a - b);
    const xs = 40;
    ss.forEach((s) => {
      const [y, z, ny, nz] = paperAt(s);
      for (let k = 0; k <= xs; k++) {
        const u = k / xs;
        P.push((u - 0.5) * PAGE.w, y, z);
        N.push(0, ny, nz);
        U.push(u, s);
      }
    });
    for (let i = 0; i < ss.length - 1; i++)
      for (let k = 0; k < xs; k++) {
        const a = i * (xs + 1) + k,
          b = a + xs + 1;
        I.push(a, a + 1, b + 1, a, b + 1, b);
      }
    return pack(P, N, U, I);
  }

  // keys: rows step up toward the back; each row a little to the right of the one in front
  const ROWS = [
    { k: "1234567890", z: 0.088, y: 0.212, x0: -0.36 },
    { k: "QWERTYUIOP", z: 0.162, y: 0.19, x0: -0.345 },
    { k: "ASDFGHJKL", z: 0.236, y: 0.168, x0: -0.33 },
    { k: "ZXCVBNM,.", z: 0.31, y: 0.146, x0: -0.315 },
  ];
  const KEY_R = 0.031,
    KEY_DX = 0.08;
  const PRINT = [0, PLATEN.y + PR * Math.sin(PHIP), PLATEN.z + PR * Math.cos(PHIP)];
  const SEG = { c: [0, 0.12, PRINT[2]], R: 0.17, dip: (25 * Math.PI) / 180 };

  const COL = {
    enamel: lin("#7a0c20"),
    enamelDark: lin("#2a0a10"),
    cream: lin("#efdcb8"),
    ink: lin("#2a1612"),
    brass: lin("#d9a645"),
    steel: lin("#c9c6c2"),
    black: lin("#141112"),
    rubber: lin("#1b1718"),
    recess: lin("#0d0a0a"),
  };

  /* ---------------- shaders ---------------- */
  const VS = `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;
uniform mat4 uM,uVP,uLVP;uniform mat3 uNM;uniform float uPaperV,uCut,uRip,uLift;out vec3 vN,vW;out vec2 vU;out vec4 vL;
void main(){vec3 p=aP;
 if(uPaperV>.5&&aU.y>uCut+.003){float g=uLift*clamp((uRip*1.25-aU.x)*6.,0.,1.);float d=aU.y-uCut;
  p+=vec3(0.,${Math.cos(PHIW).toFixed(5)},${(-Math.sin(PHIW)).toFixed(5)})*g+vec3(0.,${Math.sin(PHIW).toFixed(5)},${Math.cos(PHIW).toFixed(5)})*d*g*2.2;}
 vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=uNM*aN;vU=aU;vL=uLVP*w;gl_Position=uVP*w;}`;
  const FSH = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vN,vW;in vec2 vU;in vec4 vL;out vec4 o;
uniform vec3 uBase,uCam,uKey,uInk;uniform float uMetal,uRough,uClear,uMode,uAO,uSTop,uPageH,uCut,uShadeA,uRip,uHideTop;
uniform vec4 uRect;uniform sampler2D uTex;uniform sampler2DShadow uSh;
float shd(){vec3 p=vL.xyz/vL.w*.5+.5;if(any(lessThan(p.xy,vec2(0)))||any(greaterThan(p.xy,vec2(1))))return 1.;
 vec2 t=1./vec2(textureSize(uSh,0));float s=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)s+=texture(uSh,vec3(p.xy+vec2(x,y)*t*1.4,p.z-.0018));return s/25.;}
vec3 env(vec3 r,float ro){float b=ro*ro;
 vec3 c=mix(vec3(.03,.024,.024),vec3(.15,.12,.11),smoothstep(-.4,.75,r.y));
 c+=vec3(2.7,2.35,2.)*smoothstep(.80-b*.7,.94-b*.2,dot(r,normalize(vec3(-.5,.82,.3))));
 c+=vec3(.75,.8,.95)*smoothstep(.86-b*.7,.97-b*.2,dot(r,normalize(vec3(.95,.3,.15))));
 c+=vec3(1.3,.2,.26)*smoothstep(.62-b*.5,.9-b*.2,dot(r,normalize(vec3(.15,.3,-1.))));
 c+=vec3(.22,.05,.06)*smoothstep(.1,-.7,r.y);
 return c;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec3 n=normalize(vN);vec3 Vd=normalize(uCam-vW);
 if(uMode>3.5){float s=shd();vec2 q=vW.xz;
  float blob=smoothstep(.75,.0,length(max(abs(q-vec2(0.,-.02))-vec2(.42,.36),0.)));
  float a=(1.-s)*.55+blob*.45;a*=smoothstep(1.4,.5,length(q));o=vec4(0,0,0,a*uShadeA);return;}
 vec3 base=uBase;float rough=uRough;
 if(uMode>.5&&uMode<1.5){float a=texture(uTex,uRect.xy+vU*uRect.zw).a;base=mix(base,uInk,smoothstep(.15,.7,a));}
 if(uMode>1.5&&uMode<2.5){
  float py=uSTop-vU.y;if(py<0.||py>uPageH)discard;
  float jag=(fract(sin(floor(vU.x*90.)*12.99)*437.5)-.5)*.005+sin(vU.x*47.)*.0018;
  float e=vU.y-(uCut+jag),rip=step(vU.x,uRip*1.25-.03);
  if(uHideTop>.5&&e>0.)discard;
  if(rip>.5&&abs(e)<.0011)discard;
  base=pow(texture(uTex,vec2(vU.x,py/uPageH)).rgb,vec3(2.2));
  base=mix(base,vec3(1.,.97,.9),smoothstep(.0035,.0011,abs(e))*rip*.6);
  if(dot(n,Vd)<0.){n=-n;base*=.8;}
 }
 float s=shd();
 vec3 F0=mix(vec3(.04),base,uMetal);float NV=max(dot(n,Vd),1e-3);
 vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-NV,5.);
 vec3 R=reflect(-Vd,n);
 vec3 spec=env(R,rough)*F;
 vec3 H=normalize(uKey+Vd);float NL=max(dot(n,uKey),0.),NH=max(dot(n,H),0.);
 float a2=max(rough*rough,.003);a2*=a2;float D=a2/(3.14159*pow(NH*NH*(a2-1.)+1.,2.));
 vec3 kspec=min(D,60.)*F*NL*s*.22*vec3(1.,.93,.85);
 vec3 hemi=mix(vec3(.07,.045,.045),vec3(.42,.38,.35),n.y*.5+.5)+vec3(.32,.05,.07)*max(-n.z,0.)*.5;
 vec3 diff=base*(1.-uMetal)*(vec3(1.,.92,.82)*NL*mix(.22,1.,s)*1.25+hemi*uAO);
 float sm=uMode>1.5&&uMode<2.5?.08:1.;
 vec3 c=diff+(spec*mix(.35,1.,s*.5+.5)+kspec)*sm;
 if(uClear>0.){float Fc=.04+.96*pow(1.-NV,5.);vec3 Hc=normalize(uKey+Vd);float Dc=pow(max(dot(n,Hc),0.),180.)*6.;
  c=c*(1.-Fc*uClear)+(env(R,.05)*Fc+vec3(Dc)*NL*s*.6)*uClear;}
 c=aces(c*.92);c=pow(c,vec3(1./2.2));
 o=vec4(c,1.);}`;
  const VSD = `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uM,uLVP;void main(){gl_Position=uLVP*uM*vec4(aP,1.);}`;
  const FSD = `#version 300 es
precision mediump float;void main(){}`;

  /* ---------------- sound: small synthesized clacks, the bell, the return ---------------- */
  const Snd = (() => {
    let ac = null,
      on = true;
    try {
      on = localStorage.getItem("tw-sound") !== "off";
    } catch {}
    const A = () => {
      if (!on) return null;
      if (!ac)
        try {
          ac = new (window.AudioContext || window.webkitAudioContext)();
        } catch {
          return null;
        }
      if (ac.state === "suspended") ac.resume();
      return ac;
    };
    const noise = (a, len, pow) => {
      const b = a.createBuffer(1, Math.max(1, (a.sampleRate * len) | 0), a.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, pow);
      return b;
    };
    function click(gain = 1, at = 0) {
      const a = A();
      if (!a) return;
      const t = a.currentTime + at;
      const src = a.createBufferSource();
      src.buffer = noise(a, 0.045, 7);
      const bp = a.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1800 + Math.random() * 1400;
      bp.Q.value = 0.9;
      const g = a.createGain();
      g.gain.value = 0.42 * gain;
      src.connect(bp).connect(g).connect(a.destination);
      src.start(t);
      const o = a.createOscillator(),
        og = a.createGain();
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.05);
      og.gain.setValueAtTime(0.22 * gain, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(og).connect(a.destination);
      o.start(t);
      o.stop(t + 0.08);
    }
    function bell() {
      const a = A();
      if (!a) return;
      const t = a.currentTime;
      [
        [2093, 0.16, 1.4],
        [5770, 0.05, 0.5],
        [11300, 0.02, 0.25],
      ].forEach(([f, v, d]) => {
        const o = a.createOscillator(),
          g = a.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(v, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + d);
        o.connect(g).connect(a.destination);
        o.start(t);
        o.stop(t + d + 0.05);
      });
    }
    function ret() {
      const a = A();
      if (!a) return;
      for (let i = 0; i < 7; i++) click(0.32, i * 0.035);
      const t = a.currentTime;
      const src = a.createBufferSource();
      src.buffer = noise(a, 0.3, 1.5);
      const lp = a.createBiquadFilter();
      lp.type = "bandpass";
      lp.frequency.value = 900;
      const g = a.createGain();
      g.gain.value = 0.12;
      src.connect(lp).connect(g).connect(a.destination);
      src.start(t);
      click(0.9, 0.3);
    }
    // paper tearing: a crackle of noise sweeping up in pitch
    function rip() {
      const a = A();
      if (!a) return;
      const len = 0.46,
        t = a.currentTime;
      const b = a.createBuffer(1, (a.sampleRate * len) | 0, a.sampleRate),
        d = b.getChannelData(0);
      let burst = 0;
      for (let i = 0; i < d.length; i++) {
        if (Math.random() < 0.004) burst = 1;
        burst *= 0.995;
        const env = Math.min(1, i / (a.sampleRate * 0.03)) * Math.pow(1 - i / d.length, 0.6);
        d[i] = (Math.random() * 2 - 1) * env * (0.35 + 0.65 * burst) * (Math.random() < 0.3 ? 1 : 0.55);
      }
      const src = a.createBufferSource();
      src.buffer = b;
      const bp = a.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(3400, t + len);
      const g = a.createGain();
      g.gain.value = 0.55;
      src.connect(bp).connect(g).connect(a.destination);
      src.start(t);
    }
    function ratchet(n = 4) {
      for (let i = 0; i < n; i++) click(0.25, i * 0.05);
    }
    return {
      click,
      bell,
      ret,
      ratchet,
      rip,
      get on() {
        return on;
      },
      set on(v) {
        on = v;
        try {
          localStorage.setItem("tw-sound", v ? "on" : "off");
        } catch {}
      },
    };
  })();

  /* ---------------- the machine ---------------- */
  function create(host) {
    setCols(Math.min(innerWidth, innerHeight * 1.4) < 600 ? 17 : 26);
    PAGE.lines = COLS < 20 ? 22 : 30;
    PAGE.h = PAGE.top + PAGE.lines * PAGE.lh + 0.08;
    const cv = document.createElement("canvas");
    cv.className = "tw3d";
    const gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: false });
    if (!gl) return null;
    host.appendChild(cv);

    const shader = (t, s) => {
      const o = gl.createShader(t);
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      return o;
    };
    const prog = (v, f) => {
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, v));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, f));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name;
        u[n] = gl.getUniformLocation(p, n);
      }
      return { p, u };
    };
    let P1, P2;
    try {
      P1 = prog(VS, FSH);
      P2 = prog(VSD, FSD);
    } catch (e) {
      console.warn("typewriter:", e);
      cv.remove();
      return null;
    }
    function upload(g) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const buf = (d, loc, n) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0);
      };
      buf(g.p, 0, 3);
      buf(g.n, 1, 3);
      if (g.u) buf(g.u, 2, 2);
      else {
        gl.disableVertexAttribArray(2);
        gl.vertexAttrib2f(2, 0, 0);
      }
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, n: g.i.length };
    }

    // shadow map
    const SM = 2048,
      shTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
      [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    const shFB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const tex = (src) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };

    /* ---- the legends atlas: 8 x 8 cells of 128px, plus a wide nameplate row ---- */
    const GLYPHS = "1234567890QWERTYUIOPASDFGHJKLZXCVBNM,.⇧↵";
    const atlas = document.createElement("canvas");
    atlas.width = 1024;
    atlas.height = 1024;
    const CELL = 128;
    function drawAtlas() {
      const c = atlas.getContext("2d");
      c.clearRect(0, 0, 1024, 1024);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.textBaseline = "middle";
      [...GLYPHS].forEach((g, i) => {
        const x = (i % 8) * CELL + CELL / 2,
          y = Math.floor(i / 8) * CELL + CELL / 2 + 4;
        c.font = `700 ${/[⇧↵]/.test(g) ? 74 : 80}px "Archivo", "Helvetica Neue", Arial, sans-serif`;
        c.fillText(g, x, y);
      });
      // the margin scale, in row 6: a tick per letter, numbered every five
      {
        const y0 = 6 * CELL;
        c.fillStyle = "#fff";
        for (let i = 0; i <= COLS; i++) {
          const x = ((PAGE.mx + i * PITCH) / PAGE.w) * 1024;
          const long = i % 5 === 0;
          c.fillRect(x - 2, y0 + 8, 4, long ? 58 : 32);
          if (long && i > 0 && i < COLS) {
            c.font = `700 40px "Space Mono", "Courier New", monospace`;
            c.fillText(String(i), x, y0 + 98);
          }
        }
      }
      // the nameplate, in the last row: 8 cells wide
      c.font = `italic 600 92px "Zilla Slab", Georgia, serif`;
      c.fillText("Dinesh", 512, 7 * CELL + CELL / 2 + 6);
    }
    drawAtlas();
    let atlasTex = tex(atlas);
    const cellRect = (i) => [((i % 8) * CELL) / 1024, (Math.floor(i / 8) * CELL) / 1024, CELL / 1024, CELL / 1024];

    /* ---- the page: cream paper with fibres; each letter struck on it ---- */
    const page = document.createElement("canvas");
    page.width = 1024;
    page.height = Math.ceil(PAGE.h * PPU);
    const pc = page.getContext("2d", { willReadFrequently: true });
    const blank = document.createElement("canvas");
    blank.width = page.width;
    blank.height = page.height;
    (() => {
      const c = blank.getContext("2d");
      const g = c.createLinearGradient(0, 0, 1024, 0);
      g.addColorStop(0, "#f3e6cf");
      g.addColorStop(0.5, "#f7ecd8");
      g.addColorStop(1, "#f1e2c8");
      c.fillStyle = g;
      c.fillRect(0, 0, blank.width, blank.height);
      const id = c.getImageData(0, 0, blank.width, blank.height),
        d = id.data;
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() - 0.5) * 9;
        d[i] += n;
        d[i + 1] += n;
        d[i + 2] += n * 0.9;
      }
      c.putImageData(id, 0, 0);
      c.globalAlpha = 0.05;
      c.strokeStyle = "#8a6a45";
      for (let i = 0; i < 900; i++) {
        const x = rnd() * blank.width,
          y = rnd() * blank.height,
          a = rnd() * Math.PI;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
        c.stroke();
      }
    })();
    pc.drawImage(blank, 0, 0);
    let pageTex = tex(page);
    gl.bindTexture(gl.TEXTURE_2D, pageTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const TFONT = `"Special Elite", "Courier Prime", "Courier New", Courier, monospace`;
    const jit = (i) => {
      const a = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
      return a - Math.floor(a);
    };
    const cellOf = (line, col) => ({
      x: (PAGE.mx + col * PITCH) * PPU,
      y: (PAGE.top + line * PAGE.lh) * PPU,
    });
    let dirty = null; // rows of the page to send to the GPU
    const markDirty = (y0, y1) => {
      y0 = Math.max(0, Math.floor(y0));
      y1 = Math.min(page.height, Math.ceil(y1));
      dirty = dirty ? [Math.min(dirty[0], y0), Math.max(dirty[1], y1)] : [y0, y1];
    };
    function strikeOn(ch, line, col, idx) {
      const { x, y } = cellOf(line, col);
      const fs = FS * PPU;
      pc.save();
      pc.font = `${fs}px ${TFONT}`;
      pc.textBaseline = "alphabetic";
      const dx = (jit(idx) - 0.5) * 2.2,
        dy = (jit(idx + 31) - 0.5) * 3,
        a = 0.78 + jit(idx + 7) * 0.2;
      pc.fillStyle = `rgba(28,18,16,${a})`;
      pc.translate(x + dx, y + dy);
      pc.rotate((jit(idx + 3) - 0.5) * 0.03);
      pc.fillText(ch, 0, 0);
      // ink spread: a faint second strike, a hair off
      pc.globalAlpha = 0.22;
      pc.fillText(ch, 0.8, 0.5);
      pc.restore();
      markDirty(y - fs, y + fs * 0.4);
    }
    function eraseAt(line, col) {
      const { x, y } = cellOf(line, col);
      const fs = FS * PPU;
      pc.drawImage(blank, x - 4, y - fs, PITCH * PPU + 8, fs * 1.4, x - 4, y - fs, PITCH * PPU + 8, fs * 1.4);
      markDirty(y - fs, y + fs * 0.4);
    }
    function clearPage() {
      pc.drawImage(blank, 0, 0);
      markDirty(0, page.height);
    }
    function flushPage() {
      if (!dirty) return;
      const [y0, y1] = dirty;
      dirty = null;
      if (y1 <= y0) return;
      const img = pc.getImageData(0, y0, page.width, y1 - y0);
      gl.bindTexture(gl.TEXTURE_2D, pageTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    if (document.fonts)
      document.fonts.load(`40px "Special Elite"`).then(() => {
        // re-strike in the right face once it arrives
        if (printed) {
          clearPage();
          layout(printed).chars.forEach((c, i) => strikeOn(c.ch, c.line, c.col, i));
        }
      }, () => {});
    if (document.fonts)
      document.fonts.ready.then(() => {
        drawAtlas();
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
      });

    /* ---- meshes ---- */
    // the body's outlines, seen from the side (z forward, y up)
    const SIDE = rounded(
      [
        [0.47, 0],
        [0.47, 0.08],
        [0.4, 0.102],
        [0.06, 0.214],
        [-0.075, 0.282],
        [-0.4, 0.282],
        [-0.47, 0.2],
        [-0.47, 0],
      ],
      [0.014, 0.032, 0.06, 0.06, 0.07, 0.075, 0.06, 0.014],
    );
    const HOOD = rounded(
      [
        [-0.19, 0],
        [-0.19, 0.13],
        [-0.236, 0.272],
        [-0.4, 0.272],
        [-0.47, 0.198],
        [-0.47, 0],
      ],
      [0.006, 0.03, 0.045, 0.06, 0.05, 0.006],
    );
    const APRON = rounded(
      [
        [0.35, 0],
        [0.468, 0],
        [0.468, 0.078],
        [0.4, 0.1],
        [0.35, 0.106],
      ],
      [0.004, 0.014, 0.03, 0.03, 0.004],
    );
    const DECK = rounded(
      [
        [0.4, 0],
        [0.4, 0.09],
        [0.05, 0.134],
        [0.03, 0.12],
        [0.03, 0],
      ],
      0.008,
      3,
    );
    const END = rounded(
      [
        [-0.13, -0.075],
        [-0.13, 0.03],
        [-0.165, 0.062],
        [-0.29, 0.058],
        [-0.3, -0.075],
      ].map(([z, y]) => [z + 0.0, y]),
      [0.01, 0.03, 0.03, 0.03, 0.01],
    );
    const G = {
      // the shell: two sculpted side panels, the hood behind the typebars, the front apron, the dark key bed
      sideL: upload(extrude(SIDE, -0.535, -0.425, 0.034)),
      sideR: upload(extrude(SIDE, 0.425, 0.535, 0.034)),
      hood: upload(extrude(HOOD, -0.44, 0.44, 0.022)),
      apron: upload(extrude(APRON, -0.44, 0.44, 0.022)),
      deck: upload(extrude(DECK, -0.43, 0.43, 0.01, 3)),
      trim: upload(cyl(0.0035, 0.88, 0.001, 10)),
      floor: upload(rbox(0.88, 0.1, 0.25, 0.01)),
      foot: upload(cyl(0.03, 0.02, 0.006)),
      stem: upload(cyl(0.0034, 1, 0.001, 10)),
      rim: upload(
        lathe(
          [
            [KEY_R - 0.006, 0.0125],
            [KEY_R - 0.0013, 0.0132],
            [KEY_R, 0.0112],
            [KEY_R, 0.003],
            [KEY_R - 0.0013, 0],
            [KEY_R - 0.007, 0],
            [KEY_R - 0.007, 0.0125],
          ],
          36,
        ),
      ),
      cap: upload(dish(KEY_R - 0.0058, 0.0112, 0.0016)),
      space: upload(rbox(0.46, 0.016, 0.034, 0.008)),
      spaceArm: upload(rbox(0.012, 0.06, 0.012, 0.004)),
      bar: upload(rbox(0.0065, 0.0032, 1, 0.0015)),
      slug: upload(rbox(0.013, 0.011, 0.012, 0.003)),
      segment: upload(arcTube(SEG.R, 0.008, (-84 * Math.PI) / 180, (84 * Math.PI) / 180)),
      platen: upload(cyl(PLATEN.r, PLATEN.len, 0.004, 48)),
      platenCore: upload(cyl(0.012, PLATEN.len + 0.14, 0.002, 16)),
      knob: upload(
        lathe(
          [
            [0, 0],
            [0.03, 0],
            [0.05, 0.006],
            [0.055, 0.012],
            [0.055, 0.028],
            [0.05, 0.036],
            [0.038, 0.042],
            [0.02, 0.046],
            [0, 0.047],
          ],
          40,
        ),
      ),
      grip: upload(cyl(0.0572, 0.016, 0.002, 64)),
      endPlate: upload(extrude(END, -0.014, 0.014, 0.008, 4)),
      scale: upload(rbox(0.64, 0.014, 0.003, 0.0012)),
      scaleText: upload(quad(0.6, 0.012)),
      lineLever: upload(rbox(0.008, 0.06, 0.008, 0.003)),
      rail: upload(cyl(0.007, 1.02, 0.002, 14)),
      table: upload(rbox(0.5, 0.005, 0.2, 0.004)),
      bail: upload(cyl(0.004, 0.7, 0.001, 12)),
      roller: upload(cyl(0.011, 0.03, 0.003, 18)),
      lever: upload(cyl(0.0065, 0.17, 0.002, 14)),
      ball: upload(
        lathe(
          Array.from({ length: 13 }, (_, i) => {
            const a = -Math.PI / 2 + (i / 12) * Math.PI;
            return [Math.cos(a) * 0.017, Math.sin(a) * 0.017];
          }),
          24,
        ),
      ),
      spool: upload(cyl(0.05, 0.022, 0.004, 40)),
      spoolHub: upload(cyl(0.016, 0.032, 0.003, 20)),
      ribbon: upload(rbox(0.05, 0.016, 0.002, 0.001)),
      plate: upload(rbox(0.17, 0.032, 0.006, 0.005)),
      plateText: upload(quad(0.15, 0.028)),
      paper: upload(paperStrip()),
      ground: upload(pack([-2, 0, -2, 2, 0, -2, 2, 0, 2, -2, 0, 2], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], null, [0, 2, 1, 0, 3, 2])),
    };
    const MAT = {
      enamel: { c: COL.enamel, m: 0, r: 0.42, cl: 1, ao: 1 },
      enamelDark: { c: COL.enamelDark, m: 0, r: 0.5, cl: 0.6, ao: 1 },
      brass: { c: COL.brass, m: 1, r: 0.3, cl: 0, ao: 1 },
      brassRough: { c: COL.brass, m: 1, r: 0.5, cl: 0, ao: 1 },
      steel: { c: COL.steel, m: 1, r: 0.22, cl: 0, ao: 1 },
      steelDark: { c: lin("#7c7774"), m: 1, r: 0.35, cl: 0, ao: 1 },
      black: { c: COL.black, m: 0, r: 0.35, cl: 0.5, ao: 1 },
      rubber: { c: COL.rubber, m: 0, r: 0.75, cl: 0, ao: 1 },
      recess: { c: COL.recess, m: 0, r: 0.8, cl: 0, ao: 0.5 },
      cream: { c: COL.cream, m: 0, r: 0.38, cl: 0.4, ao: 1 },
      ribbon: { c: lin("#2a0c10"), m: 0, r: 0.6, cl: 0, ao: 1 },
      ribbonRed: { c: lin("#b0122e"), m: 0, r: 0.6, cl: 0, ao: 1 },
    };

    /* ---- keys and their typebars ---- */
    const keys = [];
    ROWS.forEach((row, ri) =>
      [...row.k].forEach((ch, i) => keys.push({ ch, glyph: GLYPHS.indexOf(ch), x: row.x0 + i * KEY_DX, y: row.y, z: row.z, ri, down: -1 })),
    );
    keys.push({ ch: "⇧", glyph: GLYPHS.indexOf("⇧"), x: ROWS[3].x0 - KEY_DX, y: ROWS[3].y, z: ROWS[3].z, ri: 3, down: -1, shift: true });
    keys.push({ ch: "↵", glyph: GLYPHS.indexOf("↵"), x: ROWS[2].x0 + 9 * KEY_DX, y: ROWS[2].y, z: ROWS[2].z, ri: 2, down: -1, ret: true });
    const keyOf = {};
    keys.forEach((k) => (keyOf[k.ch] = k));
    const SPACE = { x: 0, y: 0.128, z: 0.378, down: -1 };
    // the typebars: one per printing key, fanned around the front of the segment
    const printing = keys.filter((k) => !k.shift && !k.ret);
    const order = printing.slice().sort((a, b) => a.x - b.x || a.ri - b.ri);
    const bars = order.map((k, i) => {
      const a = (-78 + (156 * i) / (order.length - 1)) * (Math.PI / 180);
      const radial = [Math.sin(a), 0, Math.cos(a)],
        t = [Math.cos(a), 0, -Math.sin(a)];
      const pivot = V.add(SEG.c, V.mul(radial, SEG.R));
      const d0 = V.norm(V.add(V.mul(radial, Math.cos(SEG.dip)), [0, -Math.sin(SEG.dip), 0]));
      const toP = V.sub(PRINT, pivot),
        L = Math.hypot(...toP) - 0.004,
        d1 = V.norm(toP);
      const th = Math.atan2(V.dot(V.cross(d0, d1), t), V.dot(d0, d1));
      const B0 = M.B(t, V.cross(d0, t), d0);
      const bar = { pivot, t, th, B0, L, up: -1 };
      k.bar = bar;
      return bar;
    });

    /* ---- state ---- */
    let printed = "",
      want = "",
      busyUntil = 0,
      hurry = false;
    // the gap between strikes: a steady typist's pace, quicker when the field runs ahead
    const gap = (backlog, base) => (hurry ? 14 : Math.max(20, base - backlog * 7));
    const ev = []; // timed events
    const at = (t, fn) => ev.push({ t, fn });
    const st = {
      car: 0, // carriage column (animated)
      carT: 0,
      carK: 26, // carriage spring stiffness
      sTop: sTopFor(0),
      sTopT: sTopFor(0),
      lever: -1,
      shake: 0,
      vib: -1,
      cut: 9,
      rip: 0,
      lift: 0,
      hideTop: 0,
      still: false,
      zoom: 0,
      zoomT: 0,
      base: null,
      hover: null,
    };
    function layout(str) {
      const out = [];
      let line = 0,
        col = 0;
      for (const ch of str) {
        if (ch === "\n") {
          line++;
          col = 0;
          continue;
        }
        if (col >= COLS) {
          line++;
          col = 0;
          if (ch === " ") continue;
        }
        out.push({ ch, line, col });
        col++;
      }
      return { chars: out, line, col };
    }
    const MAXLINES = PAGE.lines - 1;
    const fits = (str) => layout(str).line <= MAXLINES;

    /* ---- the typing machine: one action at a time, in step with the field ---- */
    function keyFor(ch) {
      const u = ch.toUpperCase();
      if (keyOf[u] && !keyOf[u].shift && !keyOf[u].ret) return keyOf[u];
      let h = 0;
      for (const c of ch) h = (h * 31 + c.charCodeAt(0)) | 0;
      return printing[Math.abs(h) % printing.length];
    }
    function step(now) {
      if (now < busyUntil) return;
      const backlog = Math.abs(want.length - printed.length) + (want.startsWith(printed) ? 0 : 1);
      if (!want.startsWith(printed)) {
        // backspace: the carriage steps back, the letter is lifted off (a kind correction tape)
        const L0 = layout(printed);
        const last = printed[printed.length - 1];
        const lastPos = L0.chars[L0.chars.length - 1];
        printed = printed.slice(0, -1);
        if (last !== "\n" && lastPos && layout(printed).chars.length < L0.chars.length) eraseAt(lastPos.line, lastPos.col);
        retarget(false);
        Snd.click(0.45);
        busyUntil = now + gap(backlog, 70);
        return;
      }
      if (printed.length >= want.length) return;
      const ch = want[printed.length];
      const before = layout(printed);
      const next = printed + ch;
      if (!fits(next)) {
        want = printed;
        return;
      }
      const after = layout(next);
      const fast = hurry || backlog > 8;
      if (ch === "\n") {
        printed = next;
        carriageReturn(now, keyOf["↵"]);
        busyUntil = now + (fast ? 120 : 360);
        return;
      }
      const wrapped = after.line > before.line;
      const pos = after.chars[after.chars.length - 1];
      let t0 = now;
      if (wrapped) {
        // past the margin: the carriage comes back first, then the letter lands at the start of the line
        printed = printed + "";
        st.carT = 0;
        st.sTopT = sTopFor(after.line);
        st.carK = 9;
        st.lever = now;
        Snd.ret();
        t0 = now + (fast ? 90 : 300);
      }
      printed = next;
      if (ch === " ") {
        SPACE.down = t0;
        at(t0 + 40, () => {
          retarget(true);
          Snd.click(0.35);
        });
        busyUntil = t0 + gap(backlog, 55);
        return;
      }
      const k = keyFor(ch);
      k.down = t0;
      const upper = ch !== ch.toLowerCase() || /[!@#$%^&*()_+{}|:"<>?~]/.test(ch);
      if (upper) keyOf["⇧"].down = t0 - 30;
      if (k.bar) k.bar.up = t0;
      const idx = after.chars.length - 1;
      at(t0 + 55, () => {
        strikeOn(ch, pos.line, pos.col, idx);
        st.vib = performance.now();
        st.shake = 1;
        Snd.click(1);
        retarget(true);
        if (pos.col === COLS - 6) Snd.bell();
      });
      busyUntil = t0 + gap(backlog, 62);
    }
    function retarget(stepped) {
      const L = layout(printed);
      st.carT = L.col;
      st.carK = stepped ? 34 : 26;
      st.sTopT = sTopFor(L.line);
    }
    function carriageReturn(now, key) {
      if (key) key.down = now;
      st.lever = now;
      st.carK = 9;
      Snd.ret();
      at(now + 40, () => retarget(false));
      st.carK = 9;
    }

    /* ---- camera, size, picking ---- */
    let W = 1,
      H = 1,
      dpr = 1,
      VP = M.id(),
      cam = [0, 1, 2],
      fit = { tx: 0, ty: 0.22, tz: -0.04, dist: 2.4, sx: 0, sy: 0 };
    const look = { x: 0, y: 0, tx: 0, ty: 0 };
    function resize(w, h) {
      W = Math.max(1, w);
      H = Math.max(1, h);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + "px";
      cv.style.height = H + "px";
      fitCamera();
      render(performance.now(), true);
    }
    const FOV = (26 * Math.PI) / 180;
    const eyeAt = (az, el, dist, tgt) => [tgt[0] + Math.sin(az) * Math.cos(el) * dist, tgt[1] + Math.sin(el) * dist, tgt[2] + Math.cos(az) * Math.cos(el) * dist];
    // everything that must stay in view: the body, the carriage at both ends of its travel with the
    // knobs and the return lever, and the sheet standing above the platen
    function fitPoints() {
      const pts = [];
      for (const x of [-0.54, 0.54]) for (const y of [-0.04, 0.29]) for (const z of [-0.48, 0.48]) pts.push([x, y, z]);
      const ends = [PAGE.w / 2 - PAGE.mx - PITCH * 0.5, PAGE.w / 2 - PAGE.mx - COLS * PITCH - PITCH * 0.5];
      for (const cx of ends)
        for (const sx of [-1, 1]) {
          const x = cx + sx * (PLATEN.len / 2 + 0.085);
          pts.push([x, PLATEN.y + 0.06, PLATEN.z], [x, PLATEN.y - 0.07, PLATEN.z - 0.1], [x, PLATEN.y, PLATEN.z + 0.06]);
        }
      pts.push([ends[1] - PLATEN.len / 2 - 0.16, PLATEN.y + 0.15, PLATEN.z + 0.12]); // the lever's tip
      const top = paperAt(S_P + PAGE.top + 0.06);
      for (const cx of ends) for (const sx of [-1, 1]) pts.push([cx + (sx * PAGE.w) / 2, top[0], top[1]]);
      return pts;
    }
    const AZ = -24,
      EL = 27;
    // the camera distance that fits every point with a margin, and the lens shift that centres them
    // the camera distance that fits every point with a margin (over the cursor's small sway), and
    // the lens shift that centres them
    function solveFit(pts, tgt, az0, el0, swA, swE, mx, my) {
      const asp = W / H;
      const extent = (dist, az, el) => {
        const vp = M.mul(M.persp(FOV, asp, 0.05, 20), M.look(eyeAt(az, el, dist, tgt), tgt, [0, 1, 0]));
        let x0 = 9,
          x1 = -9,
          y0 = 9,
          y1 = -9;
        for (const p of pts) {
          const c = M.xf(vp, p),
            x = c[0] / c[3],
            y = c[1] / c[3];
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
        return { x0, x1, y0, y1 };
      };
      const r = (d) => d * (Math.PI / 180);
      const fits = (dist) =>
        [
          [az0 - swA, el0 - swE],
          [az0 + swA, el0 + swE],
          [az0 - swA, el0 + swE],
          [az0 + swA, el0 - swE],
        ].every(([a, e]) => {
          const q = extent(dist, r(a), r(e));
          return q.x1 - q.x0 <= 2 * (1 - mx) && q.y1 - q.y0 <= 2 * (1 - my);
        });
      let lo = 0.3,
        hi = 14;
      for (let i = 0; i < 28; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid;
        else lo = mid;
      }
      const q = extent(hi, r(az0), r(el0));
      return { dist: hi, sx: (q.x0 + q.x1) / 2, sy: (q.y0 + q.y1) / 2 };
    }
    // the close view while typing: the sheet, from just below the printing line to well above it,
    // seen almost head-on; it follows the paper as the carriage moves
    const AZC = -9,
      ELC = 15;
    let close = { dist: 1, sx: 0, sy: 0, ty: 0, tz: 0 };
    function fitCamera() {
      const asp = W / H;
      Object.assign(fit, solveFit(fitPoints(), [fit.tx, fit.ty, fit.tz], AZ, EL, 7, 4, asp < 0.8 ? 0.04 : 0.08, 0.08));
      const hi = paperAt(S_P + 0.27);
      const pts = [];
      for (const sx of [-1, 1]) {
        const x = sx * (PAGE.w / 2 + 0.05);
        // the sheet above the line, the platen, and the back row of keys below it
        pts.push([x, hi[0], hi[1]], [x, PLATEN.y - 0.06, PLATEN.z + 0.06], [sx * 0.36, ROWS[0].y, ROWS[0].z + 0.03]);
      }
      const tgt = [0, PRINT[1] + 0.02, PRINT[2] + 0.06];
      close = { ...solveFit(pts, tgt, AZC, ELC, 3, 2, asp < 0.8 ? 0.03 : 0.1, 0.06), ty: tgt[1], tz: tgt[2] };
    }
    function camera() {
      const z = ease(st.zoom),
        L = (a, b) => a + (b - a) * z;
      const az = (L(AZ, AZC) + look.x * L(7, 3)) * (Math.PI / 180),
        el = (L(EL, ELC) + look.y * L(4, 2)) * (Math.PI / 180);
      // in close, the camera rides along with the paper
      const tgt = [L(fit.tx, carX() + PAGE.w * 0.0), L(fit.ty, close.ty), L(fit.tz, close.tz)];
      const dist = Math.exp(L(Math.log(fit.dist), Math.log(close.dist)));
      cam = eyeAt(az, el, dist, tgt);
      const P = M.persp(FOV, W / H, 0.05, 20);
      P[8] += L(fit.sx || 0, close.sx);
      P[9] += L(fit.sy || 0, close.sy);
      VP = M.mul(P, M.look(cam, tgt, [0, 1, 0]));
    }
    // world → CSS px inside the canvas
    function project(p) {
      if (st.base) p = M.xf(st.base, p);
      const c = M.xf(VP, p);
      return [(c[0] / c[3] * 0.5 + 0.5) * W, (1 - (c[1] / c[3] * 0.5 + 0.5)) * H, c[3]];
    }
    const carX = () => PAGE.w / 2 - PAGE.mx - st.car * PITCH - PITCH * 0.5;
    function pick(x, y) {
      let best = null,
        bd = 1e9;
      keys.forEach((k) => {
        const p = project([k.x, k.y + 0.012, k.z]),
          r = (KEY_R * 1.4 * H) / (p[2] * 0.4618);
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < Math.min(r, 40) && d < bd) {
          bd = d;
          best = k;
        }
      });
      const sp = project([0, SPACE.y + 0.01, SPACE.z]);
      if (!best && Math.abs(sp[0] - x) < W * 0.12 && Math.abs(sp[1] - y) < 16) best = SPACE;
      const lv = project(leverTip());
      if (!best && Math.hypot(lv[0] - x, lv[1] - y) < 26) best = "lever";
      return best;
    }

    /* ---- drawing ---- */
    let cur = null; // the active program's uniforms
    const draws = [];
    const add = (g, m, mat, extra) => draws.push({ g, m, mat, extra });
    function leverBase() {
      return [carX() - PLATEN.len / 2 - 0.035, PLATEN.y + 0.06, PLATEN.z + 0.02];
    }
    function leverDir(now) {
      const t = st.lever < 0 ? 1 : (now - st.lever) / 320;
      const swing = t < 1 ? Math.sin(clamp(t) * Math.PI) * 0.8 : 0;
      return V.norm([-0.55 + swing * 0.55, 0.45, 0.7 - swing * 0.1]);
    }
    function leverTip(now = performance.now()) {
      return V.add(leverBase(), V.mul(leverDir(now), 0.17));
    }
    function orient(dir) {
      // a basis whose y is dir
      const y = V.norm(dir),
        x = V.norm(Math.abs(y[1]) > 0.9 ? V.cross([1, 0, 0], y) : V.cross(y, [0, 1, 0])),
        z = V.cross(x, y);
      return M.B(x, y, z);
    }
    function scene(now) {
      draws.length = 0;
      const shake = st.shake * 0.0018;
      // a slow, slight float: up and down, and a hint of sway
      const ft = st.still ? 0 : now / 1000;
      const fy = Math.sin(ft * 1.05) * 0.007,
        fr = Math.sin(ft * 0.7 + 1) * 0.006;
      const base = M.mul(M.T(0, fy - shake * 0.4, 0), M.mul(M.Rz(fr * 0.4), M.Rx(Math.sin(ft * 0.83) * 0.004)));
      st.base = base;
      const T = (x, y, z) => M.mul(base, M.T(x, y, z));
      // body
      add(G.sideL, base, MAT.enamel);
      add(G.sideR, base, MAT.enamel);
      add(G.hood, base, MAT.enamel);
      add(G.apron, base, MAT.enamel);
      add(G.deck, base, MAT.enamelDark);
      add(G.floor, T(0, 0.05, -0.07), MAT.recess);
      add(G.trim, M.mul(T(-0.44, 0.066, 0.468), M.Rz(-Math.PI / 2)), MAT.brass);
      for (const sx of [-1, 1]) {
        for (const z of [-0.39, 0.39]) add(G.foot, T(sx * 0.48, -0.016, z), MAT.rubber);
        // ribbon spools on the hood
        add(G.spool, T(sx * 0.36, 0.268, -0.32), MAT.black);
        add(G.spoolHub, T(sx * 0.36, 0.268, -0.32), MAT.brass);
        add(G.ribbon, M.mul(T(sx * 0.19, 0.288, -0.164), M.Ry(sx * 0.35)), MAT.ribbon);
      }
      // the brass badge on the front
      add(G.plate, T(0, 0.036, 0.471), MAT.brass);
      add(G.plateText, T(0, 0.036, 0.4745), { c: COL.brass, m: 1, r: 0.28, cl: 0, ao: 1, mode: 1, rect: [0, 7 / 8, 1, 1 / 8], ink: lin("#3b2412") });
      // the segment and typebars
      add(G.segment, T(SEG.c[0], SEG.c[1], SEG.c[2]), MAT.steelDark);
      for (const b of bars) {
        let k = 0;
        if (b.up >= 0) {
          const t = now - b.up;
          k = t < 55 ? ease(t / 55) : t < 210 ? 1 - ease((t - 55) / 155) : 0;
          if (t > 210) b.up = -1;
        }
        const m = M.mul(M.mul(T(b.pivot[0], b.pivot[1], b.pivot[2]), M.R(b.t, b.th * k)), b.B0);
        add(G.bar, M.mul(m, M.T(0, 0, b.L / 2)), MAT.steel, { scaleZ: b.L });
        add(G.slug, M.mul(m, M.T(0, 0.002, b.L)), MAT.steelDark);
      }
      // ribbon vibrator: lifts the ribbon in front of the letter as it strikes
      {
        const t = st.vib < 0 ? 1 : (now - st.vib) / 140;
        const lift = t < 1 ? Math.sin(clamp(t) * Math.PI) * 0.018 : 0;
        add(G.ribbon, T(0, PRINT[1] - 0.028 + lift, PRINT[2] + 0.012), MAT.ribbonRed);
      }
      // keys
      for (const k of [...keys, SPACE]) {
        let d = 0;
        if (k.down >= 0) {
          const t = now - k.down;
          d = t < 45 ? ease(t / 45) : t < 170 ? 1 - ease((t - 45) / 125) : 0;
          if (t > 170) k.down = -1;
        }
        const hov = st.hover === k ? 0.0025 : 0;
        if (k === SPACE) {
          add(G.space, T(0, k.y - d * 0.012, k.z), MAT.cream);
          for (const sx of [-0.17, 0.17]) add(G.spaceArm, T(sx, k.y - 0.035 - d * 0.012, k.z - 0.008), MAT.steelDark);
          continue;
        }
        const y = k.y - d * 0.014 - hov;
        const stemH = y - 0.09;
        add(G.stem, M.mul(T(k.x, 0.09, k.z + 0.004), [1, 0, 0, 0, 0, stemH, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), MAT.steelDark, { scaleY: stemH });
        add(G.rim, T(k.x, y, k.z), MAT.brass);
        add(G.cap, T(k.x, y + 0.0005, k.z), { c: COL.cream, m: 0, r: 0.34, cl: 0.7, ao: 1, mode: 1, rect: cellRect(k.glyph), ink: COL.ink });
      }
      // the carriage
      const cx = carX();
      const C = (x, y, z) => T(cx + x, y, z);
      const roll = st.sTop / PLATEN.r;
      const axisX = (m) => M.mul(m, M.Rz(-Math.PI / 2));
      add(G.platen, M.mul(axisX(C(-PLATEN.len / 2, PLATEN.y, PLATEN.z)), M.Ry(roll)), MAT.rubber);
      add(G.platenCore, axisX(C(-PLATEN.len / 2 - 0.07, PLATEN.y, PLATEN.z)), MAT.steel);
      for (const sx of [-1, 1]) {
        add(G.endPlate, C(sx * (PLATEN.len / 2 + 0.018), PLATEN.y, 0), MAT.enamel);
        const kx = sx * (PLATEN.len / 2 + 0.034);
        const km = M.mul(C(kx, PLATEN.y, PLATEN.z), M.mul(M.Rz(sx * -Math.PI / 2), M.Ry(roll * sx)));
        add(G.knob, km, MAT.brass);
        add(G.grip, M.mul(km, M.T(0, 0.014, 0)), MAT.brassRough);
      }
      // the margin scale in front of the platen, below the printing line
      {
        const f = (-34 * Math.PI) / 180,
          y = PLATEN.y + 0.053 * Math.sin(f),
          z = PLATEN.z + 0.053 * Math.cos(f);
        const m = M.mul(C(0, y, z), M.Rx(-f));
        add(G.scale, m, MAT.steel);
        add(G.scaleText, M.mul(m, M.T(0, 0, 0.0018)), { c: COL.steel, m: 1, r: 0.25, cl: 0, ao: 1, mode: 1, rect: [0, 6 / 8, 1, 1 / 8], ink: lin("#1a1414") });
        add(G.lineLever, M.mul(C(PLATEN.len / 2 + 0.05, PLATEN.y + 0.06, PLATEN.z + 0.03), M.Rx(-0.5)), MAT.steel);
      }
      add(G.rail, axisX(C(-0.51, PLATEN.y - 0.055, PLATEN.z - 0.075)), MAT.steel);
      add(G.rail, axisX(C(-0.51, PLATEN.y - 0.08, PLATEN.z + 0.01)), MAT.steel);
      // paper table behind the sheet, tilted with it
      {
        const [ty, tz] = paperAt(S_W + 0.17);
        const m = M.mul(C(0, ty - Math.sin(PHIW) * 0.014, tz - Math.cos(PHIW) * 0.014), M.Rx(Math.PI / 2 - PHIW));
        add(G.table, m, MAT.steelDark);
      }
      // paper bail, with its two rubber rollers
      {
        const [by, bz] = paperAt(S_W + 0.02);
        const bb = [by + Math.sin(PHIW) * 0.006, bz + Math.cos(PHIW) * 0.006];
        add(G.bail, axisX(C(-0.35, bb[0], bb[1])), MAT.steel);
        for (const x of [-0.14, 0.14]) add(G.roller, axisX(C(x - 0.015, bb[0], bb[1])), MAT.rubber);
      }
      // return lever
      {
        const lb = leverBase(),
          dir = leverDir(now);
        add(G.lever, M.mul(T(lb[0], lb[1], lb[2]), orient(dir)), MAT.brass);
        const tip = leverTip(now);
        add(G.ball, T(tip[0], tip[1], tip[2]), MAT.black);
      }
      // the sheet
      add(G.paper, C(0, 0, 0), { c: [1, 1, 1], m: 0, r: 0.9, cl: 0, ao: 1, mode: 2 });
    }

    const KEY = V.norm([-0.5, 1, 0.55]);
    const LVP = M.mul(M.ortho(-1.05, 1.05, -1.05, 1.05, 0.1, 6), M.look(V.mul(KEY, 3), [0, 0.15, 0], [0, 1, 0]));
    const setMat = (u, mat) => {
      gl.uniform3fv(u.uBase, mat.c);
      gl.uniform1f(u.uMetal, mat.m);
      gl.uniform1f(u.uRough, mat.r);
      gl.uniform1f(u.uClear, mat.cl || 0);
      gl.uniform1f(u.uAO, mat.ao ?? 1);
      gl.uniform1f(u.uMode, mat.mode || 0);
      if (mat.mode === 1) {
        gl.uniform4fv(u.uRect, mat.rect);
        gl.uniform3fv(u.uInk, mat.ink);
      }
    };
    function draw(now) {
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      // shadow pass
      gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
      gl.viewport(0, 0, SM, SM);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P2.p);
      gl.uniformMatrix4fv(P2.u.uLVP, false, LVP);
      gl.disable(gl.CULL_FACE);
      for (const d of draws) {
        if (d.g === G.paper) continue;
        gl.uniformMatrix4fv(P2.u.uM, false, scaled(d));
        gl.bindVertexArray(d.g.vao);
        gl.drawElements(gl.TRIANGLES, d.g.n, gl.UNSIGNED_INT, 0);
      }
      gl.enable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P1.p);
      const u = P1.u;
      gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.uniformMatrix4fv(u.uLVP, false, LVP);
      gl.uniform3fv(u.uCam, cam);
      gl.uniform3fv(u.uKey, KEY);
      gl.uniform1f(u.uSTop, st.sTop);
      gl.uniform1f(u.uPageH, PAGE.h);
      gl.uniform1f(u.uCut, st.cut);
      gl.uniform1f(u.uRip, st.rip);
      gl.uniform1f(u.uLift, st.lift);
      gl.uniform1f(u.uHideTop, st.hideTop);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shTex);
      gl.uniform1i(u.uSh, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(u.uTex, 0);
      for (const d of draws) {
        const m = scaled(d);
        gl.uniformMatrix4fv(u.uM, false, m);
        gl.uniformMatrix3fv(u.uNM, false, M.nm(d.extra ? d.m : m));
        setMat(u, d.mat);
        if (d.mat.mode === 1) gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.uniform1f(u.uPaperV, d.mat.mode === 2 ? 1 : 0);
        if (d.mat.mode === 2) {
          gl.bindTexture(gl.TEXTURE_2D, pageTex);
          gl.disable(gl.CULL_FACE);
        }
        gl.bindVertexArray(d.g.vao);
        gl.drawElements(gl.TRIANGLES, d.g.n, gl.UNSIGNED_INT, 0);
        if (d.mat.mode === 2) gl.enable(gl.CULL_FACE);
      }
      // the soft shadow on the "table"
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniformMatrix4fv(u.uM, false, M.T(0, -0.04, 0));
      gl.uniformMatrix3fv(u.uNM, false, M.nm(M.id()));
      gl.uniform1f(u.uMode, 4);
      gl.uniform1f(u.uShadeA, st.noGround ? 0 : 1);
      gl.bindVertexArray(G.ground.vao);
      gl.drawElements(gl.TRIANGLES, G.ground.n, gl.UNSIGNED_INT, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }
    // meshes built at unit length along one axis are stretched here (bars along z, stems along y)
    function scaled(d) {
      if (!d.extra) return d.m;
      if (d.extra.scaleZ) return M.mul(d.m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, d.extra.scaleZ, 0, 0, 0, 0, 1]);
      if (d.extra.scaleY) return d.m; // already scaled
      return d.m;
    }

    let last = performance.now(),
      raf = 0,
      running = false;
    function render(now, once) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // timed events
      for (let i = ev.length - 1; i >= 0; i--)
        if (now >= ev[i].t) {
          const e = ev.splice(i, 1)[0];
          e.fn();
        }
      // on a slow frame, catch up: several strikes may fall in one frame
      if (!once) for (let i = 0; i < 6 && now >= busyUntil && want !== printed; i++) step(now);
      // springs
      const k = 1 - Math.exp(-st.carK * dt);
      st.car += (st.carT - st.car) * k;
      st.sTop += (st.sTopT - st.sTop) * (1 - Math.exp(-14 * dt));
      st.shake *= Math.exp(-30 * dt);
      st.zoom += (st.zoomT - st.zoom) * (1 - Math.exp(-3.2 * dt));
      look.x += (look.tx - look.x) * (1 - Math.exp(-4 * dt));
      look.y += (look.ty - look.y) * (1 - Math.exp(-4 * dt));
      flushPage();
      camera();
      scene(now);
      draw(now);
    }
    const loop = (now) => {
      if (!running) return;
      render(now);
      raf = requestAnimationFrame(loop);
    };

    /* ---- input ---- */
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect();
      look.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      look.ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      const p = pick(e.clientX - r.left, e.clientY - r.top);
      st.hover = p && p !== "lever" ? p : null;
      cv.style.cursor = p ? "pointer" : "text";
    });
    cv.addEventListener("pointerleave", () => {
      look.tx = look.ty = 0;
      st.hover = null;
    });

    const api = {
      canvas: cv,
      sound: Snd,
      onKey: null, // set by the dialog: a key on the machine was pressed
      resize,
      open() {
        running = true;
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      },
      close() {
        running = false;
        cancelAnimationFrame(raf);
      },
      // close up on the paper while typing, or the whole machine
      zoom(on) {
        st.zoomT = on ? 1 : 0;
      },
      get zoomed() {
        return st.zoomT > 0.5;
      },
      // follow the field
      setText(v) {
        want = v;
      },
      get pending() {
        return want !== printed;
      },
      fits,
      // a key on the machine, clicked or tapped
      press(x, y) {
        const p = pick(x, y);
        if (!p) return false;
        if (p === "lever") api.onKey && api.onKey("\n");
        else if (p === SPACE) api.onKey && api.onKey(" ");
        else if (p.ret) api.onKey && api.onKey("\n");
        else if (p.shift) p.down = performance.now();
        else api.onKey && api.onKey(p.ch.toLowerCase());
        return true;
      },
      // a fresh sheet rolled in from under the platen
      reset(feedIn = true) {
        printed = "";
        want = "";
        ev.length = 0;
        clearPage();
        st.cut = 9;
        st.rip = 0;
        st.lift = 0;
        st.hideTop = 0;
        st.carT = 0;
        st.carK = 9;
        st.sTopT = sTopFor(0);
        if (feedIn) st.sTop = sTopFor(0) - PAGE.top - 0.12;
      },
      // roll the note out, tear it off at the bail; returns the note and where it is on screen
      async tear() {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        // let the last letters land, quickly
        const t0 = performance.now();
        hurry = true;
        while ((want !== printed || ev.length) && performance.now() - t0 < 20000) await wait(30);
        hurry = false;
        await wait(60);
        // 1. roll the note up past the paper bail: the knobs spin, the ratchet clicks
        const L = layout(printed);
        const target = Math.max(st.sTop, sTopFor(L.line) + (S_CUT - S_P) + PAGE.lh * 1.3 + FS * 0.2);
        st.sTopT = target;
        Snd.ratchet(Math.min(8, 3 + Math.round((target - st.sTop) / PAGE.lh)));
        await wait(340);
        st.sTop = target;
        // 2. the tear: it runs across the sheet from the left, the top half lifting away as it goes
        st.cut = S_CUT;
        Snd.rip();
        const DUR = 430,
          start = performance.now();
        await new Promise((res) => {
          const tick = () => {
            const k = clamp((performance.now() - start) / DUR);
            st.rip = k * (2 - k) * 0.96 + k * 0.04;
            st.lift = 0.022 * ease(k);
            if (!running) render(performance.now(), true);
            if (k < 1) requestAnimationFrame(tick);
            else res();
          };
          tick();
        });
        st.rip = 1;
        st.lift = 0.022;
        // 3. hand the torn note over to the page, exactly where it is
        const hW = page.width,
          hH = Math.max(8, Math.round((st.sTop - S_CUT) * PPU));
        const note = document.createElement("canvas");
        note.width = hW;
        note.height = hH;
        note.getContext("2d").drawImage(page, 0, 0, hW, hH, 0, 0, hW, hH);
        const r = cv.getBoundingClientRect();
        const cx = carX();
        const up = [0, Math.cos(PHIW), -Math.sin(PHIW)],
          out = [0, Math.sin(PHIW), Math.cos(PHIW)];
        const lifted = (s) => {
          const [y, z] = paperAt(s),
            d = s - S_CUT;
          return [y + up[1] * st.lift + out[1] * d * st.lift * 2.2, z + up[2] * st.lift + out[2] * d * st.lift * 2.2];
        };
        const top = lifted(st.sTop),
          bot = lifted(S_CUT + 0.003);
        const corner = (x, p) => {
          const q = project([cx + x, p[0], p[1]]);
          return [q[0] + r.left, q[1] + r.top];
        };
        const quadPts = [corner(-PAGE.w / 2, top), corner(PAGE.w / 2, top), corner(PAGE.w / 2, bot), corner(-PAGE.w / 2, bot)];
        st.hideTop = 1;
        render(performance.now(), true);
        return { canvas: note, quad: quadPts };
      },
      // a still of the machine, for the footer
      snapshot(w, h) {
        const was = { W, H };
        st.noGround = true;
        st.still = true;
        const zw = [st.zoom, st.zoomT];
        st.zoom = st.zoomT = 0;
        resize(w, h);
        render(performance.now(), true);
        const url = cv.toDataURL("image/png");
        st.noGround = false;
        st.still = false;
        [st.zoom, st.zoomT] = zw;
        resize(was.W, was.H);
        return url;
      },
      get soundOn() {
        return Snd.on;
      },
      set soundOn(v) {
        Snd.on = v;
      },
    };
    api.reset(false);
    return api;
  }

  window.TW3D = { create };
})();
