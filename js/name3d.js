/* ---------- DINESH in 3D: six miniature worlds inside six letters ----------
   One WebGL2 canvas and one small renderer serve all six letters. Each letter's outline is traced,
   swept into a rounded shell and filled with a room built from code. A letter grows out of its flat
   glyph while it has the "on" class (hover, focus, tap) and shrinks back into it when it loses it. */
{
  const host = $('#name');
  const cv3 = document.createElement('canvas');
  cv3.className = 'd3cv';
  cv3.setAttribute('aria-hidden', 'true');
  const gl = host ? cv3.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true }) : null;
  if (gl) {
    host.appendChild(cv3);
    host.classList.add('d3');
    /* ---- small math ---- */
    const M = {
      id() {
        const m = new Float32Array(16);
        m[0] = m[5] = m[10] = m[15] = 1;
        return m;
      },
      mul(a, b) {
        const o = new Float32Array(16);
        for (let c = 0; c < 4; c++)
          for (let r = 0; r < 4; r++) {
            let s = 0;
            for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
            o[c * 4 + r] = s;
          }
        return o;
      },
      t(x, y, z) {
        const m = M.id();
        m[12] = x;
        m[13] = y;
        m[14] = z;
        return m;
      },
      s(x, y, z) {
        const m = M.id();
        m[0] = x;
        m[5] = y;
        m[10] = z;
        return m;
      },
      rx(a) {
        const m = M.id(),
          c = Math.cos(a),
          s = Math.sin(a);
        m[5] = c;
        m[6] = s;
        m[9] = -s;
        m[10] = c;
        return m;
      },
      ry(a) {
        const m = M.id(),
          c = Math.cos(a),
          s = Math.sin(a);
        m[0] = c;
        m[2] = -s;
        m[8] = s;
        m[10] = c;
        return m;
      },
      rz(a) {
        const m = M.id(),
          c = Math.cos(a),
          s = Math.sin(a);
        m[0] = c;
        m[1] = s;
        m[4] = -s;
        m[5] = c;
        return m;
      },
      ortho(l, r, b, t, n, f) {
        const m = M.id();
        m[0] = 2 / (r - l);
        m[5] = 2 / (t - b);
        m[10] = -2 / (f - n);
        m[12] = -(r + l) / (r - l);
        m[13] = -(t + b) / (t - b);
        m[14] = -(f + n) / (f - n);
        return m;
      },
      look(e, c, u) {
        const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
          nrm = (a) => {
            const l = Math.hypot(...a);
            return a.map((x) => x / l);
          },
          cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
          dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const z = nrm(sub(e, c)),
          x = nrm(cr(u, z)),
          y = cr(z, x),
          m = M.id();
        m[0] = x[0];
        m[4] = x[1];
        m[8] = x[2];
        m[1] = y[0];
        m[5] = y[1];
        m[9] = y[2];
        m[2] = z[0];
        m[6] = z[1];
        m[10] = z[2];
        m[12] = -dt(x, e);
        m[13] = -dt(y, e);
        m[14] = -dt(z, e);
        return m;
      },
      nm(m) {
        const a = m[0],
          b = m[1],
          c = m[2],
          d = m[4],
          e = m[5],
          f = m[6],
          g = m[8],
          h = m[9],
          i = m[10];
        const C00 = e * i - h * f,
          C01 = -(b * i - h * c),
          C02 = b * f - e * c,
          C10 = -(d * i - g * f),
          C11 = a * i - g * c,
          C12 = -(a * f - d * c),
          C20 = d * h - g * e,
          C21 = -(a * h - g * b),
          C22 = a * e - d * b,
          det = a * C00 + d * C01 + g * C02 || 1;
        return new Float32Array([C00, C01, C02, C10, C11, C12, C20, C21, C22].map((v) => v / det));
      },
      ap(m, p) {
        return [
          m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
          m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
          m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
        ];
      },
    };
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => Math.pow(v, 2.2));

    /* ---- geometry builders (all return {p,n,i}) ---- */
    const pack = (P, N, I) => ({ p: new Float32Array(P), n: new Float32Array(N), i: new Uint32Array(I) });
    function rbox(w, h, d, r, seg = 7) {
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
              I.push(a, a + 1, a + seg + 2, a, a + seg + 2, a + seg + 1);
            }
        }
      return pack(P, N, I);
    }
    function lathe(prof, seg = 36) {
      const P = [],
        N = [],
        I = [],
        m = prof.length;
      for (let i = 0; i < m; i++) {
        const p = prof[i],
          pa = prof[Math.max(0, i - 1)],
          pb = prof[Math.min(m - 1, i + 1)];
        let tr = pb[0] - pa[0],
          ty = pb[1] - pa[1];
        const L = Math.hypot(tr, ty) || 1;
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
      return pack(P, N, I);
    }
    const ball = (seg = 18) =>
      lathe(
        Array.from({ length: seg + 1 }, (_, i) => {
          const a = -Math.PI / 2 + (i / seg) * Math.PI;
          return [Math.cos(a), Math.sin(a)];
        }),
        seg * 2,
      );
    // soft cylinder: a disc with rounded rims, height h, radius r, fillet f
    const cyl = (r, h, f = 0.002) =>
      lathe(
        [
          [0, 0],
          [r - f, 0],
          [r, f],
          [r, h - f],
          [r - f, h],
          [0, h],
        ],
        40,
      );
    function sweep(C, prof) {
      const P = [],
        N = [],
        I = [],
        n = C.length,
        m = prof.length;
      for (let i = 0; i < n; i++) {
        const a = C[(i - 1 + n) % n],
          b = C[(i + 1) % n];
        let tx = b[0] - a[0],
          ty = b[1] - a[1];
        const L = Math.hypot(tx, ty);
        tx /= L;
        ty /= L;
        const ox = ty,
          oy = -tx;
        for (const [pn, pz, nn, nz] of prof) {
          P.push(C[i][0] + ox * pn, C[i][1] + oy * pn, pz);
          N.push(ox * nn, oy * nn, nz);
        }
      }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < m; k++) {
          const a = i * m + k,
            b = ((i + 1) % n) * m + k,
            c = i * m + ((k + 1) % m),
            d = ((i + 1) % n) * m + ((k + 1) % m);
          I.push(a, b, c, c, b, d);
        }
      return pack(P, N, I);
    }
    function rrProf(n0, n1, z0, z1, rr, st = 5) {
      const out = [];
      for (const [cn, cz, a0] of [
        [n1 - rr, z1 - rr, 0],
        [n0 + rr, z1 - rr, 90],
        [n0 + rr, z0 + rr, 180],
        [n1 - rr, z0 + rr, 270],
      ])
        for (let s = 0; s <= st; s++) {
          const a = ((a0 + (s / st) * 90) * Math.PI) / 180,
            c = Math.cos(a),
            si = Math.sin(a);
          out.push([cn + rr * c, cz + rr * si, c, si]);
        }
      return out;
    }
    function slab(C, z0, z1) {
      const P = [],
        N = [],
        I = [],
        n = C.length;
      let cx = 0,
        cy = 0;
      C.forEach((p) => {
        cx += p[0] / n;
        cy += p[1] / n;
      });
      for (const [z, nz] of [
        [z1, 1],
        [z0, -1],
      ]) {
        const b = P.length / 3;
        P.push(cx, cy, z);
        N.push(0, 0, nz);
        C.forEach((p) => {
          P.push(p[0], p[1], z);
          N.push(0, 0, nz);
        });
        for (let i = 0; i < n; i++) I.push(b, b + 1 + i, b + 1 + ((i + 1) % n));
      }
      return pack(P, N, I);
    }
    function tube(path, rad, sides = 8) {
      const P = [],
        N = [],
        I = [],
        n = path.length;
      let nPrev = null;
      for (let i = 0; i < n; i++) {
        const a = path[Math.max(0, i - 1)],
          b = path[Math.min(n - 1, i + 1)];
        let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const L = Math.hypot(...T);
        T = T.map((x) => x / L);
        let Nn = nPrev || (Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
        const d = Nn[0] * T[0] + Nn[1] * T[1] + Nn[2] * T[2];
        Nn = [Nn[0] - T[0] * d, Nn[1] - T[1] * d, Nn[2] - T[2] * d];
        const l2 = Math.hypot(...Nn);
        Nn = Nn.map((x) => x / l2);
        nPrev = Nn;
        const B = [T[1] * Nn[2] - T[2] * Nn[1], T[2] * Nn[0] - T[0] * Nn[2], T[0] * Nn[1] - T[1] * Nn[0]];
        for (let s = 0; s <= sides; s++) {
          const an = (s / sides) * Math.PI * 2,
            c = Math.cos(an),
            si = Math.sin(an),
            nv = [Nn[0] * c + B[0] * si, Nn[1] * c + B[1] * si, Nn[2] * c + B[2] * si];
          const r = typeof rad === 'function' ? rad(i / (n - 1)) : rad;
          P.push(path[i][0] + nv[0] * r, path[i][1] + nv[1] * r, path[i][2] + nv[2] * r);
          N.push(...nv);
        }
      }
      for (let i = 0; i < n - 1; i++)
        for (let s = 0; s < sides; s++) {
          const a = i * (sides + 1) + s,
            b = a + sides + 1;
          I.push(a, b, a + 1, a + 1, b, b + 1);
        }
      return pack(P, N, I);
    }
    function leafG() {
      const P = [],
        I = [],
        R = 9,
        Cn = 4;
      for (let j = 0; j <= R; j++) {
        const t = j / R,
          w = Math.pow(Math.sin(Math.PI * t), 0.75) * 0.5;
        for (let k = 0; k <= Cn; k++) {
          const u = (k / Cn) * 2 - 1,
            x = u * w;
          P.push(x, t, Math.abs(u) * w * 0.35 - t * t * 0.18);
        }
      }
      for (let j = 0; j < R; j++)
        for (let k = 0; k < Cn; k++) {
          const a = j * (Cn + 1) + k;
          I.push(a, a + 1, a + Cn + 2, a, a + Cn + 2, a + Cn + 1);
        }
      const N = new Array(P.length).fill(0);
      for (let q = 0; q < I.length; q += 3) {
        const [a, b, c] = [I[q], I[q + 1], I[q + 2]].map((v) => v * 3);
        const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]],
          v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]],
          cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for (const x of [a, b, c]) for (let e = 0; e < 3; e++) N[x + e] += cr[e];
      }
      for (let x = 0; x < N.length; x += 3) {
        const l = Math.hypot(N[x], N[x + 1], N[x + 2]) || 1;
        N[x] /= l;
        N[x + 1] /= l;
        N[x + 2] /= l;
        if (N[x + 2] < 0) {
          N[x] *= -1;
          N[x + 1] *= -1;
          N[x + 2] *= -1;
        }
      }
      return pack(P, N, I);
    }
    function catmull(pts, steps = 6) {
      const out = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)],
          p1 = pts[i],
          p2 = pts[i + 1],
          p3 = pts[Math.min(pts.length - 1, i + 2)];
        for (let s = 0; s < steps; s++) {
          const t = s / steps,
            t2 = t * t,
            t3 = t2 * t;
          out.push(
            [0, 1, 2].map(
              (k) =>
                0.5 *
                (2 * p1[k] +
                  (-p0[k] + p2[k]) * t +
                  (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
                  (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3),
            ),
          );
        }
      }
      out.push(pts[pts.length - 1]);
      return out;
    }

    /* ---- the D outline: straight back, superellipse belly, soft left corners ---- */
    function dOutline(W, H, xr, cr) {
      const raw = [];
      const a = W - xr,
        b = H / 2,
        e = 2.5;
      const arc = (cx, cy, r, a0, a1) => {
        for (let s = 0; s <= 8; s++) {
          const t = ((a0 + ((a1 - a0) * s) / 8) * Math.PI) / 180;
          raw.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
        }
      };
      arc(cr, cr, cr, 180, 270);
      raw.push([xr, 0]);
      for (let s = 1; s < 60; s++) {
        const t = -Math.PI / 2 + (s / 60) * Math.PI,
          c = Math.cos(t),
          si = Math.sin(t);
        raw.push([xr + a * Math.pow(Math.abs(c), 2 / e), b + b * Math.sign(si) * Math.pow(Math.abs(si), 2 / e)]);
      }
      raw.push([xr, H]);
      arc(cr, H - cr, cr, 90, 180);
      // resample evenly
      const L = [0];
      for (let i = 1; i <= raw.length; i++) {
        const p = raw[i - 1],
          q = raw[i % raw.length];
        L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
      }
      const tot = L[L.length - 1],
        N = 200,
        out = [];
      let j = 0;
      for (let k = 0; k < N; k++) {
        const d = (k / N) * tot;
        while (L[j + 1] < d) j++;
        const t = (d - L[j]) / (L[j + 1] - L[j]),
          p = raw[j],
          q = raw[(j + 1) % raw.length];
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
      return out;
    }
    function offsetC(C, d) {
      const n = C.length;
      return C.map((p, i) => {
        const a = C[(i - 1 + n) % n],
          b = C[(i + 1) % n];
        let tx = b[0] - a[0],
          ty = b[1] - a[1];
        const L = Math.hypot(tx, ty);
        return [p[0] + (ty / L) * d, p[1] - (tx / L) * d];
      });
    }

    /* ---- GL plumbing ---- */
    const sh = (t, s) => {
      const o = gl.createShader(t);
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      return o;
    };
    const mkProg = (v, f) => {
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, v));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f));
      gl.bindAttribLocation(p, 0, 'aP');
      gl.bindAttribLocation(p, 1, 'aN');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name;
        u[n] = gl.getUniformLocation(p, n);
      }
      return { p, u };
    };
    const P1 = mkProg(
      `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform mat4 uM,uVP,uLVP;uniform mat3 uNM;out vec3 vN,vW;out vec4 vL;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=uNM*aN;vL=uLVP*w;gl_Position=uVP*w;}`,
      `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 vN,vW;in vec4 vL;out vec4 o;
uniform vec3 uC,uKey,uPL;uniform float uSpec,uEm,uA,uAO,uPLI,uTwo,uFlat;uniform sampler2DShadow uSh;
float shd(){vec3 p=vL.xyz/vL.w*.5+.5;if(any(lessThan(p.xy,vec2(0)))||any(greaterThan(p.xy,vec2(1))))return 1.;float s=0.;vec2 t=1.6/vec2(textureSize(uSh,0));
 for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)s+=texture(uSh,vec3(p.xy+vec2(x,y)*t,p.z-.0022));return s/25.;}
void main(){vec3 n=normalize(vN);if(uTwo>.5&&n.z<0.)n=-n;vec3 V=vec3(0,0,1);float s=shd();
 vec3 amb=mix(vec3(.46,.22,.22),vec3(1.,.93,.82),n.y*.5+.5)*.62*uAO;
 float w=max((dot(n,uKey)+.25)/1.25,0.);vec3 key=vec3(1.,.94,.84)*w*.85*mix(.42,1.,s);
 vec3 L=uPL-vW;float d=length(L);vec3 pl=vec3(1.,.7,.36)*max(dot(n,L/d)*.8+.2,0.)*uPLI/(1.+d*d*12.);
 vec3 h=normalize(uKey+V);float sp=pow(max(dot(n,h),0.),48.)*uSpec*s;float rim=pow(1.-abs(n.z),3.)*.12;
 vec3 c=uC*(amb+key+pl)+vec3(sp)+rim*vec3(1.,.9,.8)*uC+uC*uEm;c=c/(c+.75)*1.65;c=pow(c,vec3(1./2.2));c=mix(c,pow(uC,vec3(1./2.2)),uFlat);
 vec2 q=gl_FragCoord.xy;float r=fract(sin(dot(floor(q/1.2),vec2(12.9898,78.233)))*43758.5453),fb=fract(sin(dot(floor(q*vec2(.16,.55)),vec2(39.31,11.73)))*24634.63);
 c*=.985+.03*r;c=mix(c,c*.93,step(.97,fb)*.4);o=vec4(c*uA,uA);}`,
    );
    const P2 = mkProg(
      `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;uniform mat4 uM,uLVP;void main(){gl_Position=uLVP*uM*vec4(aP,1.);}`,
      `#version 300 es
precision mediump float;void main(){}`,
    );
    const SM = 2048,
      shTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const shFB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    function upload(g) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const mk = (d, loc) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      };
      mk(g.p, 0);
      mk(g.n, 1);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, n: g.i.length };
    }

    /* ---- outline tools: fillet any corner, resample, triangulate a non-convex outline ---- */
    const area2 = (P) => {
      let a = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i],
          q = P[(i + 1) % P.length];
        a += p[0] * q[1] - q[0] * p[1];
      }
      return a / 2;
    };
    const ccw = (P) => (area2(P) < 0 ? P.slice().reverse() : P);
    function fillet(P, r, steps = 7) {
      const n = P.length,
        out = [];
      for (let i = 0; i < n; i++) {
        const a = P[(i - 1 + n) % n],
          b = P[i],
          c = P[(i + 1) % n];
        const v1 = [a[0] - b[0], a[1] - b[1]],
          v2 = [c[0] - b[0], c[1] - b[1]],
          l1 = Math.hypot(...v1),
          l2 = Math.hypot(...v2),
          u1 = [v1[0] / l1, v1[1] / l1],
          u2 = [v2[0] / l2, v2[1] / l2];
        const ang = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
        if (ang > 3.05) {
          out.push(b);
          continue;
        }
        let d = Math.min(r / Math.tan(ang / 2), l1 * 0.5, l2 * 0.5);
        const rr = d * Math.tan(ang / 2),
          p1 = [b[0] + u1[0] * d, b[1] + u1[1] * d],
          p2 = [b[0] + u2[0] * d, b[1] + u2[1] * d];
        const bi = [u1[0] + u2[0], u1[1] + u2[1]],
          bl = Math.hypot(...bi),
          dc = rr / Math.sin(ang / 2),
          cc = [b[0] + (bi[0] / bl) * dc, b[1] + (bi[1] / bl) * dc];
        const a0 = Math.atan2(p1[1] - cc[1], p1[0] - cc[0]);
        let da = Math.atan2(p2[1] - cc[1], p2[0] - cc[0]) - a0;
        while (da > Math.PI) da -= 2 * Math.PI;
        while (da < -Math.PI) da += 2 * Math.PI;
        for (let s = 0; s <= steps; s++) {
          const t = a0 + (da * s) / steps;
          out.push([cc[0] + rr * Math.cos(t), cc[1] + rr * Math.sin(t)]);
        }
      }
      return out;
    }
    function resample(raw, N) {
      const L = [0];
      for (let i = 1; i <= raw.length; i++) {
        const p = raw[i - 1],
          q = raw[i % raw.length];
        L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
      }
      const tot = L[L.length - 1],
        out = [];
      let j = 0;
      for (let k = 0; k < N; k++) {
        const d = (k / N) * tot;
        while (L[j + 1] < d) j++;
        const t = (d - L[j]) / (L[j + 1] - L[j] || 1),
          p = raw[j],
          q = raw[(j + 1) % raw.length];
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
      return out;
    }
    function earcut2(P) {
      const idx = P.map((_, i) => i),
        tri = [],
        A = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      for (let k = idx.length - 1; k >= 0 && idx.length > 3; k--) {
        const n = idx.length,
          a = P[idx[(k - 1 + n) % n]],
          b = P[idx[k]],
          c = P[idx[(k + 1) % n]];
        if (Math.abs(A(a, b, c)) < 1e-9) idx.splice(k, 1);
      }
      let guard = 0;
      while (idx.length > 3 && guard++ < 20000) {
        let cut = false;
        const n = idx.length;
        for (let k = 0; k < n; k++) {
          const i0 = idx[(k - 1 + n) % n],
            i1 = idx[k],
            i2 = idx[(k + 1) % n],
            a = P[i0],
            b = P[i1],
            c = P[i2];
          if (A(a, b, c) <= 1e-10) continue;
          let ok = true;
          for (const j of idx) {
            if (j === i0 || j === i1 || j === i2) continue;
            const p = P[j];
            if (A(a, b, p) >= 0 && A(b, c, p) >= 0 && A(c, a, p) >= 0) {
              ok = false;
              break;
            }
          }
          if (ok) {
            tri.push(i0, i1, i2);
            idx.splice(k, 1);
            cut = true;
            break;
          }
        }
        if (!cut) break;
      }
      if (idx.length === 3) tri.push(...idx);
      return tri;
    }
    function slabP(C, z0, z1) {
      const P = [],
        N = [],
        I = [],
        n = C.length,
        t = earcut2(C);
      for (const [z, nz] of [
        [z1, 1],
        [z0, -1],
      ]) {
        const b = P.length / 3;
        C.forEach((p) => {
          P.push(p[0], p[1], z);
          N.push(0, 0, nz);
        });
        for (let q = 0; q < t.length; q += 3) I.push(b + t[q], b + t[q + 1], b + t[q + 2]);
      }
      return pack(P, N, I);
    }
    const poly = (pts, r, N = 230) => resample(fillet(ccw(pts), r), N);

    /* ---- letter outlines (cap height 1, width W) ---- */
    const OUTL = {
      D: (W) => dOutline(W, 1, W * 0.36, 0.1),
      I: (W) =>
        poly(
          [
            [0, 0],
            [W, 0],
            [W, 1],
            [0, 1],
          ],
          0.09,
          160,
        ),
      N: (W) => {
        const S = 0.25;
        return poly(
          [
            [0, 0],
            [S, 0],
            [S, 0.6],
            [W - S - 0.03, 0],
            [W, 0],
            [W, 1],
            [W - S, 1],
            [W - S, 0.4],
            [S + 0.03, 1],
            [0, 1],
          ],
          0.08,
        );
      },
      E: (W) => {
        const S = 0.26,
          a = 0.22,
          m = 0.2;
        return poly(
          [
            [0, 0],
            [W, 0],
            [W, a],
            [S, a],
            [S, 0.5 - m / 2],
            [W * 0.86, 0.5 - m / 2],
            [W * 0.86, 0.5 + m / 2],
            [S, 0.5 + m / 2],
            [S, 1 - a],
            [W, 1 - a],
            [W, 1],
            [0, 1],
          ],
          0.075,
        );
      },
      H: (W) => {
        const S = 0.25;
        return poly(
          [
            [0, 0],
            [S, 0],
            [S, 0.4],
            [W - S, 0.4],
            [W - S, 0],
            [W, 0],
            [W, 1],
            [W - S, 1],
            [W - S, 0.6],
            [S, 0.6],
            [S, 1],
            [0, 1],
          ],
          0.075,
        );
      },
      S: (W) => {
        // two stacked bowls; each side is its own ellipse so the outline never folds over itself at the tight turns
        const S = 0.22,
          a = W / 2 - S / 2,
          b = (1 - S) / 4,
          up = [W / 2, 1 - S / 2 - b],
          lo = [W / 2, S / 2 + b],
          el = (c, ra, rb, g) => [c[0] + ra * Math.cos(g), c[1] + rb * Math.sin(g)];
        const sp = [],
          L = [],
          R = [],
          n = 48;
        for (let k = 0; k <= n; k++) {
          const g = ((16 + (k / n) * 254) * Math.PI) / 180;
          sp.push(el(up, a, b, g));
          L.push(el(up, a - S / 2, b - S / 2, g));
          R.push(el(up, a + S / 2, b + S / 2, g));
        }
        for (let k = 1; k <= n; k++) {
          const g = ((90 - (k / n) * 254) * Math.PI) / 180;
          sp.push(el(lo, a, b, g));
          L.push(el(lo, a + S / 2, b + S / 2, g));
          R.push(el(lo, a - S / 2, b - S / 2, g));
        }
        S_SPINE = sp;
        S_STRIP = { L: L.slice(), R: R.slice() };
        return poly(L.concat(R.reverse()), 0.06, 260);
      },
    };
    let S_SPINE = null,
      S_STRIP = null;
    // the S is a ribbon: fill it as a strip between its two edges instead of cutting the outline into triangles
    function stripSlab(Ls, Rs, inset, z0, z1) {
      const P = [],
        N = [],
        I = [],
        n = Ls.length;
      const A = [],
        B = [];
      for (let i = 0; i < n; i++) {
        const l = Ls[i],
          r = Rs[i],
          dx = r[0] - l[0],
          dy = r[1] - l[1],
          d = Math.hypot(dx, dy) || 1,
          k = Math.min(inset, d * 0.45);
        A.push([l[0] + (dx / d) * k, l[1] + (dy / d) * k]);
        B.push([r[0] - (dx / d) * k, r[1] - (dy / d) * k]);
      }
      for (const [z, nz] of [
        [z1, 1],
        [z0, -1],
      ]) {
        const b = P.length / 3;
        for (let i = 0; i < n; i++) {
          P.push(A[i][0], A[i][1], z, B[i][0], B[i][1], z);
          N.push(0, 0, nz, 0, 0, nz);
        }
        for (let i = 0; i < n - 1; i++) {
          const a = b + i * 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      return pack(P, N, I);
    }

    /* ---- one letter = one scene with its own progress ---- */
    const COL = {
      cream: '#F6D9A6',
      crim: '#D9143A',
      wall: '#c42238',
      wine: '#5A1220',
      gold: '#F2B84B',
      terra: '#B95B45',
      wood: '#C58A52',
      woodL: '#dba56c',
      woodD: '#9a6538',
      leaf: '#72964A',
      leafD: '#56783a',
      sky: '#8CC8DA',
      ink: '#2a2223',
      vinyl: '#1d1819',
      steel: '#d8d0c4',
      bulb: '#fff2cf',
      snow: '#fbf6ee',
      stone: '#9c948c',
      pine: '#4f7a3e',
      orange: '#e07b39',
    };
    const GEO = {};
    const geo = (k, f) => GEO[k] || (GEO[k] = upload(f()));
    geo('ball', () => ball(16));
    geo('leaf', leafG);
    geo('mug', () =>
      lathe(
        [
          [0, 0],
          [0.011, 0],
          [0.013, 0.026],
          [0.011, 0.026],
          [0.009, 0.004],
          [0, 0.004],
        ],
        20,
      ),
    );
    geo('camb', () => rbox(0.075, 0.048, 0.04, 0.008, 3));
    geo('lens', () => cyl(0.017, 0.022, 0.003));
    geo('ltop', () => rbox(0.02, 0.012, 0.02, 0.004, 2));
    const ease = (x) => Math.max(0, Math.min(1, x)),
      sm = (x) => {
        x = ease(x);
        return x * x * (3 - 2 * x);
      },
      sg = (x, a, b) => ease((x - a) / (b - a));
    function scene(L, Wd) {
      L.OBJ = [];
      L.W = Wd;
      L.lamp = null;
      L.flash = 0;
      const OBJ = L.OBJ,
        W = Wd,
        cfg = L.cfg,
        T = cfg.T,
        DEP = cfg.DEP;
      const add = (o) => {
        if (typeof o.g === 'string') o.g = GEO[o.g];
        o.abs = !o.t;
        o.t = o.t || [0, 0, 0];
        o.r = o.r || [0, 0, 0];
        o.s = o.s || [1, 1, 1];
        o.dt = [0, 0, 0];
        o.dr = [0, 0, 0];
        o.ds = [1, 1, 1];
        o.c3 = o.c ? hex(o.c) : null;
        o.c30 = o.c0 ? hex(o.c0) : null;
        OBJ.push(o);
        return o;
      };
      const K = L.key + ((W * 100) | 0);
      const Cout = OUTL[L.key](W),
        Cin = offsetC(Cout, -T),
        Cwall = offsetC(Cout, -T + 0.008);
      add({
        g: geo(K + 'rim', () => sweep(Cout, rrProf(-T, 0, -DEP, 0, Math.min(0.04, T * 0.55)))),
        c: cfg.shell,
        c0: COL.cream,
        flat: 1,
        sp: 0.35,
        grp: 0,
      });
      add({
        g: geo(K + 'wall', () =>
          L.key === 'S'
            ? stripSlab(S_STRIP.L, S_STRIP.R, T - 0.012, -DEP, -DEP + 0.03)
            : slabP(resample(Cwall, 150), -DEP, -DEP + 0.03),
        ),
        c: cfg.wall,
        sp: 0.05,
        ao: 0.9,
        grp: 0,
        fin: [0.1, 0.36],
      });
      add({
        flat: 1,
        g: geo(K + 'lip', () => sweep(Cin, rrProf(-0.006, 0.014, -0.028, 0.005, 0.01, 3))),
        c: COL.cream,
        sp: 0.4,
        grp: 0,
      });
      if (cfg.lipO)
        add({
          flat: 1,
          g: geo(K + 'lipO', () => sweep(Cout, rrProf(-0.022, 0.006, -0.03, 0.006, 0.012, 3))),
          c: COL.cream,
          sp: 0.4,
          grp: 0,
        });
      add({
        g: geo(K + 'cap', () =>
          cfg.band
            ? sweep(Cin, [
                [0.004, 0.004, 0, 1],
                [-cfg.band, 0.004, 0, 1],
                [-cfg.band, -0.004, 0, -1],
                [0.004, -0.004, 0, -1],
              ])
            : L.key === 'S'
              ? stripSlab(S_STRIP.L, S_STRIP.R, T - 0.014, -0.004, 0.004)
              : slabP(resample(offsetC(Cin, 0.01), 150), -0.004, 0.004),
        ),
        c: COL.cream,
        flat: 1,
        sp: 0,
        t: [0, 0, 0.002],
        grp: 0,
        cap: 1,
      });
      const inX = (y, side) => {
        let m = side > 0 ? 0 : 9;
        for (const p of Cin) if (Math.abs(p[1] - y) < 0.03) m = side > 0 ? Math.max(m, p[0]) : Math.min(m, p[0]);
        return m;
      };
      cfg.build({ add, W, T, DEP, Z: -DEP, inX, L, Cin });
      // props read better a size up; on small screens they get a larger boost so each one stays recognisable
      const pk = L.pk || 1;
      L.pkB = pk;
      for (const o of OBJ)
        if (!o.par && !o.abs && !o.cap && !o.fix && o.grp >= 1 && (o.grp >= 2 || o.big) && o.film2 == null)
          o.s = o.s.map((v) => v * pk);
    }

    /* ---- reusable miniature props ---- */
    const P = {
      book: (add, x, y, z, w, h, c, tilt, grp, i, d = 0.08) =>
        add({
          g: geo('bk' + w + h + d, () => rbox(w, h, d, 0.004, 3)),
          c,
          sp: 0.15,
          t: [x, y + h / 2, z],
          r: [0, 0, -(tilt || 0)],
          grp,
          i,
          fix: 1,
        }),
      books: (
        add,
        x0,
        y,
        z,
        n,
        grp,
        i,
        hs = [0.09, 0.075, 0.1, 0.08, 0.095, 0.07, 0.085],
        cs = [COL.crim, COL.cream, COL.gold, COL.sky, COL.leaf, COL.terra, COL.wine],
        maxX = 9,
        wk = 1,
      ) => {
        let x = x0;
        for (let k = 0; k < n; k++) {
          const w = [0.022, 0.018, 0.026, 0.02, 0.024, 0.019][k % 6] * wk,
            h = hs[k % hs.length];
          if (x + w > maxX) break;
          P.book(
            add,
            x + w / 2,
            y,
            z,
            w,
            h,
            cs[k % cs.length],
            k === n - 1 ? 0.25 : 0,
            grp,
            i + k * 0.3,
            0.08 * Math.min(1.3, wk),
          );
          x += w + 0.006;
        }
      },
      shelf: (add, x, y, z, w, d, grp, i) =>
        add({
          g: geo('sh' + w + d, () => rbox(w, 0.016, d, 0.005)),
          c: COL.wood,
          sp: 0.15,
          t: [x, y, z],
          grp,
          i,
          fix: 1,
        }),
      plant: (add, x, y, z, n, grp, i, sc = 1) => {
        const p = add({
          g: geo('pot', () =>
            lathe(
              [
                [0, 0],
                [0.022, 0],
                [0.028, 0.04],
                [0.031, 0.046],
                [0.026, 0.046],
                [0, 0.04],
              ],
              24,
            ),
          ),
          c: COL.terra,
          sp: 0.2,
          t: [x, y, z],
          s: [sc, sc, sc],
          grp,
          i,
        });
        for (let q = 0; q < n; q++) {
          const a = (q / n) * Math.PI * 2;
          add({
            g: geo('leaf', leafG),
            c: q % 2 ? COL.leaf : COL.leafD,
            sp: 0.25,
            two: 1,
            t: [Math.cos(a) * 0.006, 0.04, Math.sin(a) * 0.006],
            r: [-0.55 - (q % 2) * 0.25, a + Math.PI / 2, 0],
            s: [0.04, 0.055 + (q % 3) * 0.01, 0.04],
            par: p,
            grp,
            i: i + 1,
            sway: q,
          });
        }
        return p;
      },
      vine: (add, pts, grp) => {
        const path = catmull(pts, 7);
        add({
          g: geo('vn' + pts.length + pts[0].join(), () => tube(path, (t) => 0.0055 * (1 - t * 0.45), 6)),
          c: COL.leafD,
          sp: 0.15,
          grp,
          i: 0,
        });
        path.forEach((p, k) => {
          if (k % 2) return;
          const side = (k / 2) % 2 ? 1 : -1,
            sc = 0.045 + ((k * 7) % 5) * 0.004,
            q = k / path.length;
          add({
            g: geo('leaf', leafG),
            c: k % 4 ? COL.leaf : COL.leafD,
            sp: 0.25,
            two: 1,
            t: [p[0], p[1], p[2] + 0.004],
            r: [0.35, side * 0.6, side * (1.9 + q * 0.6)],
            s: [sc, sc * 1.15, sc],
            grp,
            i: Math.round(q * 10),
            sway: k,
          });
        });
      },
      pendant: (add, L, x, y, z, len, grp, i, col = COL.gold, sz = 1) => {
        const lp = add({ g: null, t: [x, y, z], grp, i, swing: 1 });
        add({
          g: geo('cord' + len, () =>
            tube(
              [
                [0, 0, 0],
                [0, -len / 2, 0],
                [0, -len, 0],
              ],
              0.0028,
              5,
            ),
          ),
          c: COL.ink,
          sp: 0.1,
          par: lp,
          grp,
          i,
        });
        add({
          g: geo('shade', () =>
            lathe(
              [
                [0.004, 0],
                [0.012, 0],
                [0.055, -0.045],
                [0.058, -0.05],
                [0.053, -0.052],
                [0.01, -0.005],
                [0.004, -0.004],
              ],
              32,
            ),
          ),
          c: col,
          sp: 0.6,
          t: [0, -len, 0],
          s: [sz, sz, sz],
          par: lp,
          grp,
          i,
        });
        L.lamp = add({
          g: geo('ball', () => ball(16)),
          c: COL.bulb,
          sp: 0,
          em: 2.2,
          t: [0, -len - 0.045 * sz, 0],
          s: [0.016 * sz, 0.016 * sz, 0.016 * sz],
          par: lp,
          grp,
          i,
        });
        return lp;
      },
      desklamp: (add, L, x, y, z, dir, grp, i) => {
        const b = add({ g: geo('dlb', () => cyl(0.018, 0.006, 0.002)), c: COL.ink, sp: 0.3, t: [x, y, z], grp, i });
        add({
          g: geo('dla', () =>
            tube(
              [
                [0, 0, 0],
                [0.012, 0.05, 0],
                [0.03, 0.07, 0],
              ],
              0.0025,
              5,
            ),
          ),
          c: COL.ink,
          sp: 0.3,
          r: [0, dir > 0 ? 0 : Math.PI, 0],
          par: b,
          grp,
          i,
        });
        const h = add({
          g: geo('dlh', () =>
            lathe(
              [
                [0.003, 0],
                [0.008, 0],
                [0.02, -0.022],
                [0.016, -0.024],
                [0.003, -0.003],
              ],
              20,
            ),
          ),
          c: COL.gold,
          sp: 0.6,
          t: [dir * 0.03, 0.072, 0],
          r: [0, 0, dir * 0.7],
          par: b,
          grp,
          i,
        });
        L.lamp = add({
          g: 'ball',
          c: COL.bulb,
          sp: 0,
          em: 2,
          t: [0, -0.02, 0],
          s: [0.008, 0.008, 0.008],
          par: h,
          grp,
          i,
        });
        return b;
      },
      note: (add, x, y, z, c, grp, i, rz = 0, k = 1) =>
        add({
          g: geo('note', () => rbox(0.035, 0.035, 0.003, 0.002, 2)),
          c,
          sp: 0.05,
          t: [x, y, z],
          r: [0, 0, rz],
          s: [k, k, k],
          grp,
          i,
          flutter: 1,
        }),
      cloud: (add, x, y, z, sc, grp, i) => {
        const c = add({ g: null, t: [x, y, z], s: [sc, sc, sc], grp, i, drift: 1 });
        for (const [ox, oy, r] of [
          [-0.045, 0, 0.035],
          [0, 0.018, 0.048],
          [0.048, 0, 0.033],
          [0.02, -0.012, 0.03],
        ])
          add({ g: 'ball', c: COL.snow, sp: 0.15, t: [ox, oy, 0], s: [r, r * 0.85, r * 0.8], par: c, grp, i });
        return c;
      },
      tree: (add, x, y, z, sc, grp, i) => {
        const t = add({ g: null, t: [x, y, z], s: [sc, sc, sc], grp, i, treesway: 1 });
        add({ g: geo('trunk', () => cyl(0.008, 0.04)), c: COL.woodD, sp: 0.1, par: t, grp, i });
        [
          [0.03, 0.06, 0.05],
          [0.07, 0.05, 0.04],
          [0.105, 0.04, 0.03],
        ].forEach(([y0, r, h]) =>
          add({
            g: geo('cone' + r, () =>
              lathe(
                [
                  [0, 0],
                  [r, 0],
                  [0, h + 0.02],
                ],
                10,
              ),
            ),
            c: COL.pine,
            sp: 0.15,
            t: [0, y0, 0],
            par: t,
            grp,
            i,
          }),
        );
        return t;
      },
    };

    /* ---- the six scenes ---- */
    const CFG = {
      D: {
        T: 0.06,
        DEP: 0.4,
        shell: COL.cream,
        wall: COL.wall,
        band: 0.17,
        build({ add, W, T, Z, inX, L }) {
          const F = T,
            inR = (y) => inX(y, 1);
          add({
            g: geo('rugD', () => cyl(0.16, 0.008, 0.004)),
            c: '#e9cc98',
            sp: 0.05,
            t: [0.44, F, -0.18],
            s: [1, 1, 0.7],
            grp: 1,
            i: 0,
          });
          P.shelf(add, 0.25, 0.6, Z + 0.08, 0.24, 0.12, 1, 1);
          P.books(add, 0.14, 0.608, Z + 0.085, 4, 2, 1, [0.125, 0.105, 0.13, 0.11], undefined, 0.37, 1.35);
          const wv = add({
            g: geo('wrec', () => cyl(0.05, 0.004, 0.0015)),
            c: COL.vinyl,
            sp: 0.9,
            t: [0.3, 0.79, Z + 0.04],
            r: [Math.PI / 2, 0, 0],
            grp: 2,
            i: 3,
            spin: 0.6,
          });
          add({
            g: geo('wlab', () => cyl(0.017, 0.002, 0.0008)),
            c: COL.gold,
            sp: 0.2,
            t: [0, 0.004, 0],
            par: wv,
            grp: 2,
            i: 3,
          });
          // record player on a cabinet
          const cab = add({ g: null, t: [0.22, F, -0.22], s: [1.15, 1.15, 1.15], grp: 1, i: 2 });
          add({
            g: geo('cab', () => rbox(0.2, 0.15, 0.15, 0.016)),
            c: COL.wood,
            sp: 0.18,
            t: [0, 0.075, 0],
            par: cab,
            grp: 1,
            i: 2,
          });
          for (const dx of [-0.05, 0.05]) {
            add({
              g: geo('drw', () => rbox(0.086, 0.11, 0.012, 0.008, 4)),
              c: COL.woodL,
              sp: 0.2,
              t: [dx, 0.07, 0.077],
              par: cab,
              grp: 1,
              i: 2,
            });
            add({
              g: 'ball',
              c: COL.gold,
              sp: 0.8,
              t: [dx, 0.1, 0.085],
              s: [0.008, 0.008, 0.008],
              par: cab,
              grp: 1,
              i: 2,
            });
          }
          add({
            g: geo('plinth', () => rbox(0.18, 0.026, 0.13, 0.008)),
            c: COL.cream,
            sp: 0.35,
            t: [0, 0.163, 0],
            par: cab,
            grp: 1,
            i: 2,
          });
          const rec = add({
            g: geo('rec', () => cyl(0.052, 0.006, 0.002)),
            c: COL.vinyl,
            sp: 0.9,
            t: [-0.018, 0.176, 0],
            par: cab,
            grp: 2,
            i: 3,
            spin: 2.4,
          });
          add({
            g: geo('lab', () => cyl(0.017, 0.002, 0.0008)),
            c: COL.crim,
            sp: 0.2,
            t: [0, 0.0062, 0],
            par: rec,
            grp: 2,
            i: 3,
          });
          add({
            g: geo('arm', () =>
              tube(
                [
                  [0.04, 0, 0.04],
                  [0.038, 0, 0],
                  [0.012, 0, -0.008],
                ],
                0.0028,
                6,
              ),
            ),
            c: COL.steel,
            sp: 1,
            t: [0.04, 0.184, 0],
            par: cab,
            grp: 2,
            i: 3,
          });
          for (let k = 0; k < 3; k++) {
            const n = add({ g: null, t: [0.2, F + 0.22, -0.2], s: [1.3, 1.3, 1.3], grp: 2, i: 6, note: k });
            const c = k === 1 ? COL.gold : COL.cream;
            add({ g: 'ball', c, sp: 0.4, s: [0.013, 0.01, 0.008], r: [0, 0, 0.35], par: n, grp: 2, i: 6 });
            add({
              g: geo('stem', () =>
                tube(
                  [
                    [0.011, 0.002, 0],
                    [0.011, 0.045, 0],
                  ],
                  0.0022,
                  5,
                ),
              ),
              c,
              sp: 0.3,
              par: n,
              grp: 2,
              i: 6,
            });
            add({
              g: geo('flag8', () =>
                tube(
                  [
                    [0.011, 0.045, 0],
                    [0.024, 0.034, 0],
                    [0.026, 0.022, 0],
                  ],
                  0.002,
                  5,
                ),
              ),
              c,
              sp: 0.3,
              par: n,
              grp: 2,
              i: 6,
            });
          }
          // beanbag with headphones
          const sx = Math.min(0.56, inR(0.2) - 0.19);
          add({
            g: 'ball',
            c: '#c8102e',
            sp: 0.25,
            t: [sx, F + 0.07, -0.2],
            s: [0.17, 0.085, 0.15],
            grp: 1,
            i: 3,
            breathe: 1,
          });
          add({
            g: 'ball',
            c: '#c8102e',
            sp: 0.25,
            t: [sx + 0.03, F + 0.15, -0.31],
            s: [0.14, 0.115, 0.075],
            r: [-0.25, 0, 0],
            grp: 1,
            i: 4,
            breathe: 1,
          });
          const hp = add({
            g: null,
            t: [sx - 0.01, F + 0.165, -0.17],
            r: [-0.5, 0.5, 0.15],
            s: [1.3, 1.3, 1.3],
            grp: 2,
            i: 5,
            bob: 1,
          });
          add({
            g: geo('band', () =>
              tube(
                Array.from({ length: 17 }, (_, i) => {
                  const a = (i / 16) * Math.PI;
                  return [Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0];
                }),
                0.0075,
                8,
              ),
            ),
            c: COL.cream,
            sp: 0.5,
            par: hp,
            grp: 2,
            i: 5,
          });
          for (const s2 of [-1, 1]) {
            add({
              g: geo('cup', () => cyl(0.023, 0.02, 0.006)),
              c: COL.cream,
              sp: 0.5,
              t: [s2 * 0.046, -0.004, 0],
              r: [0, 0, (s2 * Math.PI) / 2],
              par: hp,
              grp: 2,
              i: 5,
            });
            add({
              g: geo('pad', () => cyl(0.017, 0.008, 0.003)),
              c: COL.crim,
              sp: 0.2,
              t: [s2 * 0.026, -0.004, 0],
              r: [0, 0, (s2 * Math.PI) / 2],
              par: hp,
              grp: 2,
              i: 5,
            });
          }
          P.plant(add, Math.min(sx + 0.2, inR(0.15) - 0.06), F, -0.08, 7, 2, 7, 1.3);
          P.pendant(add, L, Math.min(0.5, inR(0.8) - 0.14), 1 - T, -0.22, 0.1, 2, 2, COL.gold, 1.4);
          const fr = add({
            g: geo('fr1', () => rbox(0.11, 0.13, 0.012, 0.004, 3)),
            c: COL.cream,
            sp: 0.3,
            t: [Math.min(0.58, inR(0.55) - 0.12), 0.52, Z + 0.04],
            r: [0, 0, 0.04],
            s: [1.25, 1.25, 1.25],
            grp: 2,
            i: 4,
            tilt: 1,
          });
          add({
            g: geo('art1', () => rbox(0.084, 0.104, 0.004, 0.001, 2)),
            c: '#f0c27a',
            sp: 0,
            t: [0, 0, 0.007],
            par: fr,
            grp: 2,
            i: 4,
          });
          add({
            g: geo('dot', () => cyl(0.026, 0.004, 0.001)),
            c: COL.crim,
            sp: 0,
            t: [-0.008, 0.012, 0.009],
            r: [Math.PI / 2, 0, 0],
            par: fr,
            grp: 2,
            i: 4,
          });
          add({
            g: geo('blk', () => rbox(0.036, 0.03, 0.004, 0.001, 2)),
            c: COL.wine,
            sp: 0,
            t: [0.017, -0.03, 0.009],
            par: fr,
            grp: 2,
            i: 4,
          });
          P.vine(
            add,
            [
              [0.34, 1.005, -0.2],
              [0.2, 1.04, -0.13],
              [0.07, 1.03, -0.07],
              [-0.03, 0.95, -0.02],
              [-0.065, 0.82, 0.01],
              [-0.06, 0.68, 0.02],
              [-0.03, 0.57, 0.03],
            ],
            3,
          );
        },
      },

      I: {
        T: 0.045,
        DEP: 0.4,
        shell: COL.cream,
        wall: COL.wall,
        build({ add, W, T, L }) {
          const cx = W / 2,
            iw = W - 2 * T;
          add({
            g: geo('drawI' + ((iw * 100) | 0), () => rbox(iw - 0.012, 0.19, 0.02, 0.01, 4)),
            c: COL.crim,
            sp: 0.3,
            t: [cx, T + 0.1, -0.035],
            grp: 1,
            i: 0,
          });
          add({ g: 'ball', c: COL.gold, sp: 0.9, t: [cx, T + 0.11, -0.02], s: [0.013, 0.013, 0.013], grp: 2, i: 1 });
          P.shelf(add, cx, 0.4, -0.2, iw, 0.34, 1, 1);
          P.shelf(add, cx, 0.67, -0.2, iw, 0.34, 1, 2);
          for (const [dx, h, r, lid] of [
            [-0.04, 0.09, 0.036, COL.wood],
            [0.045, 0.072, 0.03, COL.terra],
          ]) {
            const j = add({
              g: geo('jar' + h, () =>
                lathe(
                  [
                    [0, 0],
                    [r, 0],
                    [r + 0.003, 0.006],
                    [r + 0.003, h - 0.006],
                    [r - 0.004, h],
                    [0, h],
                  ],
                  22,
                ),
              ),
              c: '#6b4128',
              sp: 1.1,
              t: [cx + dx, 0.408, -0.22],
              grp: 2,
              i: 2,
            });
            add({ g: geo('lid' + h, () => cyl(r, 0.014, 0.004)), c: lid, sp: 0.3, t: [0, h, 0], par: j, grp: 2, i: 2 });
            add({
              g: geo('glint' + h, () => rbox(0.005, h * 0.45, 0.002, 0.001, 1)),
              c: COL.snow,
              sp: 0,
              em: 0.4,
              t: [-r * 0.5, h * 0.55, r * 0.85],
              par: j,
              grp: 2,
              i: 2,
            });
          }
          const mk = add({
            g: geo('moka', () =>
              lathe(
                [
                  [0, 0],
                  [0.026, 0],
                  [0.022, 0.034],
                  [0.016, 0.04],
                  [0.024, 0.046],
                  [0.027, 0.078],
                  [0.014, 0.088],
                  [0.004, 0.096],
                  [0, 0.098],
                ],
                8,
              ),
            ),
            c: COL.steel,
            sp: 1.2,
            t: [cx, 0.678, -0.22],
            s: [1.25, 1.25, 1.25],
            grp: 2,
            i: 3,
            puff: 1,
          });
          add({
            g: geo('mh', () =>
              tube(
                [
                  [0.026, 0.07, 0],
                  [0.045, 0.068, 0],
                  [0.046, 0.05, 0],
                  [0.03, 0.046, 0],
                ],
                0.004,
                5,
              ),
            ),
            c: COL.ink,
            sp: 0.3,
            par: mk,
            grp: 2,
            i: 3,
          });
          P.pendant(add, L, cx, 1 - T, -0.2, 0.05, 2, 4, COL.gold, 0.9);
          P.vine(
            add,
            [
              [W * 0.7, 1.01, -0.1],
              [W + 0.01, 1.0, -0.05],
              [W + 0.035, 0.9, -0.01],
              [W + 0.03, 0.8, 0.01],
            ],
            3,
          );
          const top = 1.004;
          add({
            g: geo('saucer', () => cyl(0.055, 0.008, 0.003)),
            c: COL.cream,
            sp: 0.5,
            t: [cx, top, -0.2],
            grp: 3,
            i: 1,
          });
          const mug = add({
            g: geo('mugI', () =>
              lathe(
                [
                  [0, 0],
                  [0.03, 0],
                  [0.036, 0.004],
                  [0.04, 0.065],
                  [0.036, 0.065],
                  [0.032, 0.008],
                  [0, 0.008],
                ],
                28,
              ),
            ),
            c: COL.cream,
            sp: 0.6,
            t: [cx, top + 0.008, -0.2],
            s: [1.15, 1.15, 1.15],
            grp: 3,
            i: 2,
            settle: 1,
          });
          add({
            g: geo('coffee', () => cyl(0.035, 0.003, 0.001)),
            c: '#4a2a18',
            sp: 0.8,
            t: [0, 0.054, 0],
            par: mug,
            grp: 3,
            i: 2,
          });
          add({
            g: geo('mugh', () =>
              tube(
                [
                  [0.038, 0.05, 0],
                  [0.06, 0.045, 0],
                  [0.06, 0.022, 0],
                  [0.039, 0.018, 0],
                ],
                0.006,
                6,
              ),
            ),
            c: COL.cream,
            sp: 0.6,
            par: mug,
            grp: 3,
            i: 2,
          });
          for (let k = 0; k < 3; k++)
            add({
              g: geo('steam', () =>
                tube(
                  Array.from({ length: 10 }, (_, q) => [Math.sin(q * 0.9) * 0.008, q * 0.012, 0]),
                  (t) => 0.005 * (1 - t * 0.6),
                  6,
                ),
              ),
              c: COL.snow,
              sp: 0,
              em: 0.25,
              t: [cx - 0.014 + k * 0.014, top + 0.09, -0.2],
              s: [1.2, 1.2, 1.2],
              grp: 3,
              i: 4,
              steam: k,
            });
        },
      },

      N: {
        T: 0.055,
        DEP: 0.4,
        shell: COL.cream,
        wall: COL.wall,
        build({ add, W, T, Z, L }) {
          const S = 0.25,
            A = [S + 0.04, 0.8],
            B = [W - S - 0.04, 0.2],
            n = 6,
            dx = (B[0] - A[0]) / (n - 1),
            dy = (B[1] - A[1]) / (n - 1);
          for (let k = 0; k < n + 2; k++) {
            const out = k >= n,
              x = A[0] + dx * k,
              y = A[1] + dy * k - 0.03;
            add({
              g: geo('stepN2', () => rbox(0.11, 0.042, 0.3, 0.008, 3)),
              c: k % 2 ? COL.crim : COL.cream,
              sp: 0.3,
              fix: 1,
              t: out
                ? [B[0] + 0.03 * (k - n + 1), B[1] - 0.035 - 0.06 * (k - n + 1), -0.02 + (k - n) * 0.11]
                : [x, y, -0.16],
              grp: out ? 3 : 1,
              i: out ? k - n + 2 : k * 0.5,
            });
          }
          L.travel = { A, B: [B[0] + 0.03, B[1] - 0.09] };
          add({
            g: 'ball',
            c: COL.bulb,
            sp: 0,
            em: 2.6,
            s: [0.022, 0.022, 0.022],
            t: [0, 0, -0.08],
            grp: 2,
            i: 6,
            travel: 1,
          });
          const wx = S / 2,
            wy = 0.76;
          add({
            g: geo('winsky2', () => rbox(0.14, 0.2, 0.006, 0.045, 4)),
            c: COL.sky,
            sp: 0,
            em: 0.25,
            t: [wx, wy, Z + 0.035],
            grp: 1,
            i: 1,
          });
          add({
            g: 'ball',
            c: COL.leaf,
            sp: 0.1,
            t: [wx - 0.03, wy - 0.09, Z + 0.04],
            s: [0.065, 0.04, 0.006],
            grp: 2,
            i: 2,
          });
          add({
            g: 'ball',
            c: COL.leafD,
            sp: 0.1,
            t: [wx + 0.035, wy - 0.095, Z + 0.042],
            s: [0.056, 0.032, 0.006],
            grp: 2,
            i: 2,
          });
          add({
            g: 'ball',
            c: COL.snow,
            sp: 0,
            em: 0.2,
            t: [wx, wy + 0.05, Z + 0.045],
            s: [0.03, 0.016, 0.004],
            grp: 2,
            i: 3,
            windrift: 1,
          });
          add({
            g: geo('winfr2', () =>
              tube(
                Array.from({ length: 25 }, (_, q) => {
                  const a = (q / 24) * Math.PI * 2;
                  return [Math.cos(a) * 0.073, Math.sin(a) * 0.103, 0];
                }),
                0.008,
                6,
              ),
            ),
            c: COL.cream,
            sp: 0.3,
            t: [wx, wy, Z + 0.04],
            grp: 1,
            i: 1,
          });
          P.shelf(add, wx, 0.42, -0.2, S - 2 * T, 0.22, 1, 2);
          P.plant(add, wx, 0.428, -0.18, 7, 2, 4, 1.5);
          for (let k = 0; k < 3; k++) {
            const nt = P.note(add, S + 0.1, 0.86, Z + 0.06, ['#f3d36b', COL.cream, '#f2a3b3'][k], 2, 5, 0.08, 1.5);
            nt.flyout = k;
            nt.fdir = [-0.6, 1, 1];
          }
          for (let k = 0; k < 2; k++) {
            const pl = add({ g: null, t: [wx + 0.02, wy - 0.02, Z + 0.08], grp: 3, i: 5 + k });
            pl.flyout = k * 1.5;
            pl.fdir = [0.9, 0.35, 1.4];
            add({
              g: geo('plane', () =>
                lathe(
                  [
                    [0, 0],
                    [0.03, 0],
                    [0, 0.1],
                  ],
                  3,
                ),
              ),
              c: k ? '#f3d36b' : COL.snow,
              sp: 0.2,
              em: 0.15,
              r: [-Math.PI / 2, 0, 0],
              s: [1.5, 0.35, 1.5],
              par: pl,
              grp: 3,
              i: 5 + k,
            });
            add({
              g: geo('planek', () => rbox(0.004, 0.012, 0.07, 0.002, 1)),
              c: COL.cream,
              sp: 0.2,
              t: [0, -0.008, -0.02],
              par: pl,
              grp: 3,
              i: 5 + k,
            });
          }
          const rx = W - S / 2;
          add({
            g: geo('desk2', () => rbox(0.24, 0.016, 0.22, 0.005)),
            c: COL.wood,
            sp: 0.2,
            t: [rx + 0.04, 0.56, -0.14],
            grp: 1,
            i: 3,
          });
          const lt = add({
            g: geo('lapb', () => rbox(0.075, 0.006, 0.05, 0.003, 2)),
            c: COL.steel,
            sp: 0.8,
            t: [rx + 0.03, 0.571, -0.09],
            r: [0, -0.3, 0],
            s: [1.75, 1.75, 1.75],
            grp: 2,
            i: 5,
          });
          const sc = add({
            g: geo('laps', () => rbox(0.075, 0.05, 0.004, 0.003, 2)),
            c: COL.ink,
            sp: 0.5,
            t: [0, 0.026, -0.025],
            r: [-0.25, 0, 0],
            par: lt,
            grp: 2,
            i: 5,
          });
          add({
            g: geo('code', () => rbox(0.04, 0.006, 0.002, 0.001, 1)),
            c: COL.cream,
            sp: 0,
            em: 1.2,
            t: [0, 0.006, 0.003],
            par: sc,
            grp: 2,
            i: 5,
            blink: 1,
          });
          add({
            g: geo('code2', () => rbox(0.026, 0.006, 0.002, 0.001, 1)),
            c: COL.crim,
            sp: 0,
            em: 1,
            t: [-0.007, -0.008, 0.003],
            par: sc,
            grp: 2,
            i: 5,
          });
          const dl = P.desklamp(add, L, rx + 0.11, 0.568, -0.2, -1, 2, 6);
          dl.s = [1.4, 1.4, 1.4];
          const mgN = add({
            g: geo('mugN', () =>
              lathe(
                [
                  [0, 0],
                  [0.022, 0],
                  [0.026, 0.004],
                  [0.028, 0.05],
                  [0.024, 0.05],
                  [0.021, 0.006],
                  [0, 0.006],
                ],
                24,
              ),
            ),
            c: COL.crim,
            sp: 0.5,
            t: [rx + 0.13, 0.568, 0.0],
            s: [1.6, 1.6, 1.6],
            grp: 3,
            i: 4,
          });
          add({
            g: geo('mugNh', () =>
              tube(
                [
                  [0.027, 0.04, 0],
                  [0.043, 0.036, 0],
                  [0.043, 0.018, 0],
                  [0.027, 0.014, 0],
                ],
                0.005,
                6,
              ),
            ),
            c: COL.crim,
            sp: 0.5,
            par: mgN,
            grp: 3,
            i: 4,
          });
          for (let k = 0; k < 2; k++)
            add({
              g: geo('steam', () =>
                tube(
                  Array.from({ length: 10 }, (_, q) => [Math.sin(q * 0.9) * 0.008, q * 0.012, 0]),
                  (t) => 0.005 * (1 - t * 0.6),
                  6,
                ),
              ),
              c: COL.snow,
              sp: 0,
              em: 0.25,
              t: [rx + 0.12 + k * 0.02, 0.66, 0.0],
              s: [1.5, 1.5, 1.5],
              grp: 3,
              i: 5,
              steam: k,
            });
          const ch = add({ g: null, t: [rx + 0.03, T, 0.03], r: [0, -0.4, 0], s: [1.9, 1.9, 1.9], grp: 3, i: 3 });
          add({
            g: geo('seat', () => rbox(0.05, 0.008, 0.05, 0.003, 2)),
            c: COL.cream,
            sp: 0.3,
            t: [0, 0.05, 0],
            par: ch,
            grp: 3,
            i: 3,
          });
          add({
            g: geo('back', () => rbox(0.05, 0.05, 0.008, 0.003, 2)),
            c: COL.cream,
            sp: 0.3,
            t: [0, 0.077, -0.022],
            par: ch,
            grp: 3,
            i: 3,
          });
          for (const [lx, lz] of [
            [-0.02, -0.02],
            [0.02, -0.02],
            [-0.02, 0.02],
            [0.02, 0.02],
          ])
            add({ g: geo('leg', () => cyl(0.003, 0.05)), c: COL.wood, sp: 0.1, t: [lx, 0, lz], par: ch, grp: 3, i: 3 });
        },
      },

      E: {
        T: 0.05,
        DEP: 0.4,
        shell: COL.cream,
        wall: COL.wall,
        build({ add, W, T, Z, L }) {
          const S = 0.26;
          P.books(
            add,
            T + 0.04,
            1 - 0.22 + T,
            -0.15,
            5,
            2,
            0,
            [0.112, 0.095, 0.115, 0.1, 0.108],
            undefined,
            W - T - 0.06,
            1.55,
          );
          P.book(add, W - 0.05, 1 - 0.22 + T, 0.02, 0.034, 0.11, COL.gold, 0.55, 3, 2, 0.09);
          const mon = add({ g: null, t: [W * 0.5, 0.5, Z + 0.2], s: [1.5, 1.5, 1.5], grp: 2, i: 2 });
          add({ g: geo('mon', () => rbox(0.15, 0.08, 0.012, 0.006, 3)), c: COL.ink, sp: 0.5, par: mon, grp: 2, i: 2 });
          add({
            g: geo('ui', () => rbox(0.13, 0.062, 0.003, 0.003, 2)),
            c: '#5a3e7a',
            sp: 0,
            em: 0.9,
            t: [0, 0, 0.008],
            par: mon,
            grp: 2,
            i: 3,
            glow: 1,
          });
          add({
            g: geo('uib', () => rbox(0.028, 0.028, 0.002, 0.014, 4)),
            c: COL.cream,
            sp: 0,
            em: 1,
            t: [-0.022, 0, 0.011],
            par: mon,
            grp: 2,
            i: 3,
          });
          add({ g: 'uib', c: COL.cream, sp: 0, em: 1, t: [0.018, 0, 0.011], par: mon, grp: 2, i: 3, blink: 1 });
          add({
            g: geo('kb', () => rbox(0.1, 0.006, 0.03, 0.003, 2)),
            c: COL.cream,
            sp: 0.3,
            t: [W * 0.5, 0.5 - 0.1 + T + 0.004, 0.0],
            s: [1.45, 1.45, 1.45],
            grp: 3,
            i: 3,
          });
          const dl = P.desklamp(add, L, S - T + 0.03, 0.5 - 0.1 + T, -0.16, 1, 2, 4);
          dl.s = [1.3, 1.3, 1.3];
          for (let k = 0; k < 2; k++) {
            const nt = P.note(add, S * 0.55, 0.68, Z + 0.05, k ? '#f2a3b3' : '#f3d36b', 2, 6, 0.1, 1.5);
            nt.flyout = k;
            nt.fdir = [-0.9, 0.7, 1];
          }
          const cam = add({
            g: 'camb',
            c: COL.ink,
            sp: 0.5,
            t: [W * 0.42, T + 0.039, -0.02],
            r: [0, -0.35, 0],
            s: [1.65, 1.65, 1.65],
            grp: 3,
            i: 4,
          });
          add({ g: 'lens', c: '#3b3436', sp: 1.2, t: [0, 0, 0.02], r: [Math.PI / 2, 0, 0], par: cam, grp: 3, i: 4 });
          add({ g: 'ltop', c: COL.steel, sp: 0.8, t: [-0.02, 0.028, 0], par: cam, grp: 3, i: 4 });
          add({
            g: geo('box', () => rbox(0.06, 0.05, 0.06, 0.006, 3)),
            c: COL.woodL,
            sp: 0.2,
            t: [W * 0.72, T + 0.035, -0.16],
            s: [1.4, 1.4, 1.4],
            grp: 2,
            i: 5,
          });
          add({
            g: geo('boxl', () => rbox(0.062, 0.008, 0.062, 0.003, 2)),
            c: COL.crim,
            sp: 0.2,
            t: [W * 0.72, T + 0.076, -0.16],
            s: [1.4, 1.4, 1.4],
            grp: 2,
            i: 6,
          });
          const pc = add({
            g: null,
            t: [W * 0.5, 0.5 - 0.1 + T + 0.02, -0.02],
            r: [0, 0.35, 0],
            s: [1.6, 1.6, 1.6],
            grp: 3,
            i: 5,
          });
          add({
            g: geo('pcl', () =>
              lathe(
                [
                  [0, 0],
                  [0.011, 0],
                  [0.011, 0.2],
                  [0, 0.2],
                ],
                6,
              ),
            ),
            c: '#f3c13a',
            sp: 0.3,
            r: [0, 0, -Math.PI / 2],
            par: pc,
            grp: 3,
            i: 5,
          });
          add({
            g: geo('pct', () =>
              lathe(
                [
                  [0, 0],
                  [0.011, 0],
                  [0.003, 0.028],
                  [0, 0.034],
                ],
                6,
              ),
            ),
            c: '#e8c9a0',
            sp: 0.2,
            t: [0.2, 0, 0],
            r: [0, 0, -Math.PI / 2],
            par: pc,
            grp: 3,
            i: 5,
          });
          add({
            g: geo('pcr', () => cyl(0.0115, 0.022, 0.002)),
            c: '#e58aa0',
            sp: 0.2,
            t: [-0.022, 0, 0],
            r: [0, 0, -Math.PI / 2],
            par: pc,
            grp: 3,
            i: 5,
          });
          const cup = add({
            g: geo('pcup', () =>
              lathe(
                [
                  [0, 0],
                  [0.024, 0],
                  [0.026, 0.06],
                  [0.022, 0.06],
                  [0.02, 0.005],
                  [0, 0.005],
                ],
                24,
              ),
            ),
            c: COL.crim,
            sp: 0.4,
            t: [T + 0.06, 0.5 - 0.1 + T, 0.03],
            s: [1.5, 1.5, 1.5],
            grp: 3,
            i: 6,
            big: 1,
          });
          [
            ['#f3c13a', 0.1, -0.2],
            [COL.cream, 0.085, 0.15],
            ['#5f8f9c', 0.095, 0.35],
          ].forEach(([c, h, a], q) => {
            const p2 = add({ g: null, t: [-0.008 + q * 0.008, 0.01, 0], r: [0, 0, a], par: cup, grp: 3, i: 6 });
            add({ g: geo('pp' + h, () => cyl(0.0045, h, 0.001)), c, sp: 0.3, par: p2, grp: 3, i: 6 });
            add({
              g: geo('ppt', () =>
                lathe(
                  [
                    [0, 0],
                    [0.0045, 0],
                    [0, 0.012],
                  ],
                  8,
                ),
              ),
              c: '#e8c9a0',
              sp: 0.2,
              t: [0, h, 0],
              par: p2,
              grp: 3,
              i: 6,
            });
          });
          P.vine(
            add,
            [
              [0.3, 1.005, -0.18],
              [0.15, 1.03, -0.1],
              [0.03, 1.0, -0.04],
              [-0.04, 0.9, -0.01],
              [-0.055, 0.76, 0.01],
              [-0.04, 0.64, 0.02],
            ],
            3,
          );
        },
      },

      S: {
        T: 0.05,
        DEP: 0.4,
        shell: COL.cream,
        wall: COL.wall,
        build({ add, W, T, Z, L }) {
          const sp = S_SPINE,
            n = sp.length;
          L.film = sp.slice(4, Math.floor(n * 0.44));
          for (let k = 0; k < 6; k++)
            add({
              g: geo('frm', () => rbox(0.034, 0.04, 0.003, 0.003, 2)),
              c: k % 3 ? COL.ink : COL.gold,
              sp: 0.3,
              t: [0, 0, Z + 0.036],
              s: [1.2, 1.2, 1.2],
              grp: 2,
              i: 1,
              film: k,
              nf: 6,
            });
          // a ribbon of film unspools out of the top tip and curls into the air
          L.film2 = catmull(
            [
              [W * 0.83, 0.93, -0.2],
              [W * 0.95, 0.98, -0.12],
              [W + 0.08, 1.06, -0.02],
              [W + 0.18, 1.02, 0.06],
              [W + 0.2, 0.9, 0.1],
              [W + 0.12, 0.82, 0.14],
            ],
            8,
          );
          for (let k = 0; k < 8; k++)
            add({
              g: geo('frm2', () => rbox(0.04, 0.046, 0.004, 0.004, 2)),
              c: k % 2 ? COL.ink : '#3b3436',
              sp: 0.4,
              grp: 3,
              i: k * 0.3,
              film2: k,
            });
          const topY = 1 - 0.22 + T;
          const cam = add({
            g: 'camb',
            c: COL.ink,
            sp: 0.5,
            t: [W * 0.4, topY + 0.039, -0.1],
            r: [0, -0.3, 0],
            s: [1.65, 1.65, 1.65],
            grp: 2,
            i: 2,
          });
          add({ g: 'lens', c: '#3b3436', sp: 1.3, t: [0, 0, 0.02], r: [Math.PI / 2, 0, 0], par: cam, grp: 2, i: 2 });
          L.flashObj = add({
            g: geo('flashb', () => cyl(0.012, 0.002, 0.001)),
            c: COL.snow,
            sp: 0,
            em: 0,
            t: [0, 0, 0.043],
            r: [Math.PI / 2, 0, 0],
            par: cam,
            grp: 2,
            i: 2,
          });
          add({ g: 'ltop', c: COL.steel, sp: 0.8, t: [-0.02, 0.028, 0], par: cam, grp: 2, i: 2 });
          for (const [dx, c] of [
            [0.1, COL.gold],
            [0.15, '#3b3436'],
          ])
            add({
              g: geo('can', () => cyl(0.011, 0.03, 0.003)),
              c,
              sp: 0.6,
              t: [W * 0.4 + dx, topY, -0.16],
              s: [1.5, 1.5, 1.5],
              grp: 2,
              i: 3,
            });
          const ph = add({
            g: geo('photo', () => rbox(0.07, 0.055, 0.006, 0.003, 2)),
            c: COL.cream,
            sp: 0.3,
            t: [W * 0.5, 0.5, Z + 0.06],
            r: [0, 0, -0.06],
            s: [1.6, 1.6, 1.6],
            grp: 2,
            i: 4,
            tilt: 1,
          });
          add({
            g: geo('ph1', () => rbox(0.054, 0.04, 0.002, 0.001, 1)),
            c: COL.sky,
            sp: 0,
            t: [0, 0, 0.004],
            par: ph,
            grp: 2,
            i: 4,
          });
          add({
            g: geo('ph2', () =>
              lathe(
                [
                  [0, 0],
                  [0.016, 0],
                  [0, 0.02],
                ],
                4,
              ),
            ),
            c: COL.leafD,
            sp: 0,
            t: [-0.008, -0.018, 0.006],
            r: [0, 0.78, 0],
            par: ph,
            grp: 2,
            i: 4,
          });
          const cl = add({
            g: geo('clb', () => rbox(0.075, 0.05, 0.012, 0.004, 2)),
            c: COL.ink,
            sp: 0.4,
            t: [W * 0.64, T + 0.042, 0.0],
            r: [0, -0.35, 0],
            s: [1.7, 1.7, 1.7],
            grp: 3,
            i: 3,
          });
          for (let q = 0; q < 3; q++)
            add({
              g: geo('stripe', () => rbox(0.012, 0.05, 0.002, 0.001, 1)),
              c: COL.cream,
              sp: 0,
              t: [-0.026 + q * 0.026, 0, 0.007],
              r: [0, 0, 0.5],
              par: cl,
              grp: 3,
              i: 3,
            });
          const arm = add({ g: null, t: [-0.037, 0.027, 0], par: cl, grp: 3, i: 3, clap: 1 });
          add({
            g: geo('clt', () => rbox(0.075, 0.012, 0.012, 0.003, 2)),
            c: COL.ink,
            sp: 0.4,
            t: [0.0375, 0.006, 0],
            par: arm,
            grp: 3,
            i: 3,
          });
          for (let q = 0; q < 3; q++)
            add({
              g: 'stripe',
              c: COL.cream,
              sp: 0,
              t: [0.012 + q * 0.026, 0.006, 0.007],
              s: [1, 0.24, 1],
              r: [0, 0, 0.5],
              par: arm,
              grp: 3,
              i: 3,
            });
          const ln = add({
            g: geo('lanb', () => cyl(0.018, 0.006, 0.002)),
            c: COL.ink,
            sp: 0.4,
            t: [W * 0.3, T, -0.12],
            s: [1.7, 1.7, 1.7],
            grp: 2,
            i: 6,
          });
          add({
            g: geo('lang', () =>
              lathe(
                [
                  [0, 0],
                  [0.016, 0],
                  [0.018, 0.02],
                  [0.014, 0.042],
                  [0, 0.044],
                ],
                16,
              ),
            ),
            c: COL.bulb,
            sp: 0.3,
            em: 1.6,
            t: [0, 0.006, 0],
            par: ln,
            grp: 2,
            i: 6,
            lantern: 1,
          });
          add({
            g: geo('lanc', () =>
              lathe(
                [
                  [0, 0],
                  [0.019, 0],
                  [0.01, 0.012],
                  [0, 0.014],
                ],
                16,
              ),
            ),
            c: COL.ink,
            sp: 0.4,
            t: [0, 0.05, 0],
            par: ln,
            grp: 2,
            i: 6,
          });
          add({
            g: geo('lanh', () =>
              tube(
                [
                  [-0.01, 0.064, 0],
                  [0, 0.074, 0],
                  [0.01, 0.064, 0],
                ],
                0.002,
                5,
              ),
            ),
            c: COL.ink,
            sp: 0.4,
            par: ln,
            grp: 2,
            i: 6,
          });
          L.lamp = add({ g: null, t: [0, 0.025, 0], par: ln, grp: 2, i: 6 });
          const rl = add({
            g: geo('reel', () => cyl(0.075, 0.012, 0.003)),
            c: COL.steel,
            sp: 1,
            t: [W * 0.18, T + 0.02 + 0.075 * 1.5, 0.08],
            r: [Math.PI / 2, 0, 0],
            s: [1.5, 1.5, 1.5],
            grp: 3,
            i: 2,
            roll: 1.2,
          });
          for (let q = 0; q < 5; q++) {
            const a = (q / 5) * Math.PI * 2;
            add({
              g: geo('rh', () => cyl(0.018, 0.014, 0.002)),
              c: COL.ink,
              sp: 0.3,
              t: [Math.cos(a) * 0.042, -0.001, Math.sin(a) * 0.042],
              par: rl,
              grp: 3,
              i: 2,
            });
          }
          add({
            g: geo('rhub', () => cyl(0.011, 0.016, 0.002)),
            c: COL.gold,
            sp: 0.8,
            t: [0, -0.002, 0],
            par: rl,
            grp: 3,
            i: 2,
          });
          add({
            g: geo('rtail', () =>
              tube(
                [
                  [-0.075, 0, 0],
                  [-0.11, -0.03, 0],
                  [-0.13, -0.07, 0.01],
                ],
                0.0035,
                5,
              ),
            ),
            c: COL.ink,
            sp: 0.4,
            t: [0, 0.006, 0],
            par: rl,
            grp: 3,
            i: 3,
          });
          const pb = add({
            g: geo('pbk', () =>
              lathe(
                [
                  [0, 0],
                  [0.03, 0],
                  [0.042, 0.09],
                  [0.038, 0.09],
                  [0, 0.004],
                ],
                20,
              ),
            ),
            c: COL.crim,
            sp: 0.3,
            t: [W * 0.82, T, 0.06],
            s: [1.5, 1.5, 1.5],
            grp: 3,
            i: 4,
          });
          add({
            g: geo('pbr', () => cyl(0.043, 0.012, 0.002)),
            c: COL.cream,
            sp: 0.3,
            t: [0, 0.07, 0],
            par: pb,
            grp: 3,
            i: 4,
          });
          for (let q = 0; q < 9; q++) {
            const a = q * 2.4,
              r = 0.012 + (q % 3) * 0.01;
            add({
              g: 'ball',
              c: q % 4 ? COL.snow : '#f3d36b',
              sp: 0.1,
              t: [Math.cos(a) * r, 0.092 + (q % 3) * 0.008, Math.sin(a) * r],
              s: [0.011, 0.01, 0.011],
              par: pb,
              grp: 3,
              i: 4 + q * 0.1,
            });
          }
          for (let q = 0; q < 3; q++)
            add({
              g: 'ball',
              c: COL.snow,
              sp: 0.1,
              t: [0.02 - q * 0.012, 0.11, 0.01],
              s: [0.011, 0.01, 0.011],
              par: pb,
              grp: 3,
              i: 5,
              pop2: q,
            });
          P.vine(
            add,
            [
              [W * 0.86, 0.98, -0.12],
              [W * 0.97, 0.92, -0.05],
              [W + 0.02, 0.82, -0.01],
              [W + 0.015, 0.72, 0.01],
            ],
            3,
          );
        },
      },

      H: {
        T: 0.05,
        DEP: 0.4,
        shell: COL.cream,
        wall: COL.wall,
        build({ add, W, T, Z, L }) {
          const S = 0.25,
            lx = S / 2,
            rx = W - S / 2;
          // left stem: a window onto snowy peaks that push forward out of the frame
          const wy = 0.76;
          add({
            g: geo('hsky2', () => rbox(S - 2 * T - 0.02, 0.24, 0.006, 0.035, 4)),
            c: COL.sky,
            sp: 0,
            em: 0.25,
            t: [lx, wy, Z + 0.035],
            grp: 1,
            i: 1,
          });
          add({
            g: geo('hfr2', () => rbox(S - 2 * T - 0.006, 0.256, 0.004, 0.04, 4)),
            c: COL.cream,
            sp: 0.3,
            t: [lx, wy, Z + 0.032],
            grp: 1,
            i: 1,
          });
          for (const [dx, dz, k, c] of [
            [-0.02, 0.1, 1.5, '#5f8f9c'],
            [0.035, 0.06, 1.2, '#7aa3ad'],
          ]) {
            add({
              g: geo('pkH', () =>
                lathe(
                  [
                    [0, 0],
                    [0.05, 0],
                    [0, 0.09],
                  ],
                  4,
                ),
              ),
              c,
              sp: 0.1,
              t: [lx + dx, wy - 0.12, Z + dz],
              s: [k, k, k * 0.6],
              grp: 2,
              i: 2,
            });
            add({
              g: geo('pksH', () =>
                lathe(
                  [
                    [0, 0],
                    [0.017, 0],
                    [0, 0.03],
                  ],
                  4,
                ),
              ),
              c: COL.snow,
              sp: 0.1,
              t: [lx + dx, wy - 0.12 + 0.06 * k, Z + dz + 0.002],
              s: [k, k, k * 0.6],
              grp: 2,
              i: 2,
            });
          }
          add({
            g: 'ball',
            c: COL.snow,
            sp: 0,
            em: 0.2,
            t: [lx, wy + 0.08, Z + 0.05],
            s: [0.03, 0.015, 0.005],
            grp: 2,
            i: 3,
            windrift: 1,
          });
          // birds leaving the window, on a loop
          for (let k = 0; k < 3; k++) {
            const bd = add({
              g: geo('bird', () =>
                tube(
                  [
                    [-0.02, 0.012, 0],
                    [-0.008, 0.002, 0],
                    [0, 0.006, 0],
                    [0.008, 0.002, 0],
                    [0.02, 0.012, 0],
                  ],
                  0.0035,
                  5,
                ),
              ),
              c: COL.ink,
              sp: 0.1,
              t: [lx, wy + 0.02, Z + 0.08],
              s: [1.3, 1.3, 1.3],
              grp: 2,
              i: 4,
            });
            bd.flyout = k;
            bd.fdir = [-1.3, 0.8, 1.2];
          }
          // a big pine standing in front of the left foot
          P.tree(add, lx - 0.02, 0, 0.05, 2, 3, 2);
          // the crossbar: a rope bridge that reaches out towards you and sways
          const by = 0.4 + T,
            bx0 = S - T + 0.01,
            bx1 = W - S + T - 0.01,
            br = add({ g: null, t: [0, by, -0.12], grp: 2, i: 2, bridge: 1 });
          for (let k = 0; k < 7; k++) {
            const x = bx0 + ((bx1 - bx0) * (k + 0.5)) / 7,
              sag = -Math.sin((Math.PI * (k + 0.5)) / 7) * 0.014;
            add({
              g: geo('plankH2', () => rbox(0.032, 0.01, 0.26, 0.003, 2)),
              c: k % 2 ? COL.wood : COL.woodL,
              sp: 0.15,
              t: [x, sag + 0.005, 0],
              par: br,
              grp: 2,
              i: 2 + k * 0.2,
            });
          }
          for (const z of [-0.12, 0.12])
            add({
              g: geo('ropeH' + ((W * 100) | 0) + z, () =>
                tube(
                  catmull(
                    [
                      [bx0, 0.055, z],
                      [(bx0 + bx1) / 2, 0.035, z],
                      [bx1, 0.055, z],
                    ],
                    8,
                  ),
                  0.003,
                  5,
                ),
              ),
              c: COL.woodD,
              sp: 0.1,
              par: br,
              grp: 2,
              i: 3,
            });
          // right stem: map and compass, bigger; the backpack waits outside the right foot
          const mp = add({
            g: geo('map', () => rbox(0.11, 0.13, 0.004, 0.003, 2)),
            c: COL.cream,
            sp: 0.1,
            t: [rx, 0.83, Z + 0.05],
            r: [0, 0, -0.04],
            s: [1.35, 1.35, 1.35],
            grp: 2,
            i: 2,
            tilt: 1,
          });
          add({
            g: geo('trail', () =>
              tube(
                catmull(
                  [
                    [-0.035, -0.045, 0.003],
                    [-0.01, -0.01, 0.003],
                    [0.015, -0.025, 0.003],
                    [0.03, 0.04, 0.003],
                  ],
                  6,
                ),
                0.0035,
                5,
              ),
            ),
            c: COL.crim,
            sp: 0,
            par: mp,
            grp: 2,
            i: 2,
          });
          add({
            g: 'ball',
            c: COL.gold,
            sp: 0.8,
            t: [0.03, 0.04, 0.006],
            s: [0.008, 0.008, 0.008],
            par: mp,
            grp: 2,
            i: 2,
          });
          const cp = add({
            g: geo('comp', () => cyl(0.032, 0.01, 0.004)),
            c: COL.gold,
            sp: 0.9,
            t: [rx, 0.67, Z + 0.08],
            r: [Math.PI / 2, 0, 0],
            s: [1.5, 1.5, 1.5],
            grp: 2,
            i: 3,
          });
          add({
            g: geo('compf', () => cyl(0.026, 0.002, 0.001)),
            c: COL.cream,
            sp: 0.2,
            t: [0, 0.011, 0],
            par: cp,
            grp: 2,
            i: 3,
          });
          add({
            g: geo('needle', () => rbox(0.006, 0.002, 0.04, 0.001, 1)),
            c: COL.crim,
            sp: 0.2,
            t: [0, 0.013, 0],
            par: cp,
            grp: 2,
            i: 3,
            needle: 1,
          });
          const bp = add({
            g: geo('bp', () => rbox(0.06, 0.075, 0.04, 0.012, 3)),
            c: COL.orange,
            sp: 0.3,
            t: [rx + 0.04, 0.068, 0.07],
            r: [0, -0.5, 0],
            s: [1.8, 1.8, 1.8],
            grp: 3,
            i: 4,
            breathe: 1,
          });
          add({
            g: geo('bpp', () => rbox(0.042, 0.03, 0.012, 0.006, 2)),
            c: '#c9652b',
            sp: 0.3,
            t: [0, -0.012, 0.024],
            par: bp,
            grp: 3,
            i: 4,
          });
          add({
            g: geo('bps', () =>
              tube(
                [
                  [-0.018, 0.03, -0.02],
                  [-0.018, 0.045, -0.01],
                  [-0.018, 0.03, 0.0],
                ],
                0.003,
                5,
              ),
            ),
            c: '#8a4a22',
            sp: 0.2,
            par: bp,
            grp: 3,
            i: 4,
          });
          // outside: a bigger flag on the right pillar and two clouds drifting past
          const pole = add({
            g: geo('pole2', () => cyl(0.005, 0.24)),
            c: COL.ink,
            sp: 0.4,
            t: [rx, 1, -0.2],
            grp: 3,
            i: 2,
          });
          add({
            g: geo('flag', () => rbox(0.08, 0.05, 0.004, 0.003, 2)),
            c: COL.crim,
            sp: 0.2,
            t: [0.062, 0.2, 0],
            s: [1.5, 1.5, 1.5],
            par: pole,
            grp: 3,
            i: 3,
            wave: 1,
          });
          P.cloud(add, -0.06, 0.92, -0.04, 1.15, 3, 4);
          P.cloud(add, W * 0.55, 1.1, -0.2, 0.9, 3, 5);
        },
      },
    };

    /* ---- engine: one canvas, one renderer, six letters ---- */
    const LETTERS = [...host.querySelectorAll('.lw')].map((wrap, idx) => ({
      wrap,
      btn: wrap.querySelector('.l'),
      key: 'DINESH'[idx],
      cfg: CFG['DINESH'[idx]],
      prog: 0,
      active: false,
      built: false,
      W: 0,
    }));
    let PK = 1.2,
      cw = 1,
      ch = 1,
      dpr = 1,
      ppu = 100,
      padL = 0,
      padT = 0,
      raf3 = 0,
      last = 0;
    const IN = 0.8,
      OUTT = 0.6,
      key3 = (() => {
        const v = [-0.45, 0.78, 0.6],
          l = Math.hypot(...v);
        return v.map((x) => x / l);
      })();
    function measure() {
      const fs = parseFloat(getComputedStyle(host).fontSize) || 100;
      padL = Math.round(fs * 0.6);
      padT = Math.round(fs * 0.8);
      // keep the miniature props proportionate to the letter cavity: one restrained scale for all six
      // (a bigger boost on small sizes let several worlds spill beyond their letterforms)
      PK = 1.08;
      const padB = fs * 0.45,
        padR = fs * 0.5;
      cw = Math.round(host.offsetWidth + padL + padR);
      ch = Math.round(host.offsetHeight + padT + padB);
      Object.assign(cv3.style, { left: `${-padL}px`, top: `${-padT}px`, width: cw + 'px', height: ch + 'px' });
      // render at the screen's real pixel density (supersampled on 1x screens) and snap the canvas to whole device pixels so nothing is resampled
      const dd = devicePixelRatio || 1;
      dpr = Math.min(dd < 1.5 ? 2 : dd, 3, 4096 / cw);
      cv3.width = Math.round(cw * dpr);
      cv3.height = Math.round(ch * dpr);
      const r = cv3.getBoundingClientRect(),
        fx = (r.left * dd) % 1,
        fy = (r.top * dd) % 1;
      cv3.style.left = `${-padL - fx / dd}px`;
      cv3.style.top = `${-padT - fy / dd}px`;
      const c2 = document.createElement('canvas').getContext('2d');
      c2.font = `900 ${fs}px Archivo, system-ui, sans-serif`;
      const m = c2.measureText('H');
      const capH = m.actualBoundingBoxAscent || fs * 0.72,
        fa = m.fontBoundingBoxAscent || fs * 0.95,
        fd = m.fontBoundingBoxDescent || fs * 0.25;
      ppu = capH;
      for (const L of LETTERS) {
        const base = L.wrap.offsetTop + (L.wrap.offsetHeight - (fa + fd)) / 2 + fa;
        L.cx = padL + L.wrap.offsetLeft + L.wrap.offsetWidth / 2;
        L.cy = padT + base - capH / 2;
        L.Wm = Math.max(0.24, Math.min(0.95, (L.wrap.offsetWidth - 0.075 * fs) / capH));
      }
    }
    function ensure(L) {
      L.pk = PK;
      if (!L.built || Math.abs(L.Wm - L.W) > 0.04 || L.pkB !== PK) {
        scene(L, L.Wm);
        L.built = true;
      }
    }
    function worldOf(L, o, G, now) {
      if (o._f === now) return o._m;
      let m = o.par ? worldOf(L, o.par, G, now) : G;
      const p = L.prog;
      const gv = o.grp === 0 ? 1 : o.grp === 1 ? sg(p, 0.42, 0.95) : o.grp === 2 ? sg(p, 0.5, 1) : sg(p, 0.62, 1),
        off = Math.min(0.45, (o.i || 0) * 0.04),
        loc = o.grp ? ease((gv - off) / (1 - off)) : 1,
        app = o.grp ? 1 - Math.pow(1 - loc, 3) : 1;
      m = M.mul(
        m,
        M.t(o.t[0] + o.dt[0], o.t[1] + o.dt[1] - (o.grp && !o.par ? (1 - app) * 0.03 : 0), o.t[2] + o.dt[2]),
      );
      const r = [o.r[0] + o.dr[0], o.r[1] + o.dr[1], o.r[2] + o.dr[2]];
      m = M.mul(m, M.mul(M.rz(r[2]), M.mul(M.ry(r[1]), M.rx(r[0]))));
      const pp =
        L.cfg.pop && o.grp >= 2
          ? ((x) => {
              const c1 = 1.7,
                c3 = c1 + 1;
              return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
            })(loc)
          : app;
      const k = Math.max(0.0001, pp);
      m = M.mul(m, M.s(o.s[0] * k * o.ds[0], o.s[1] * k * o.ds[1], o.s[2] * k * o.ds[2]));
      o._f = now;
      o._m = m;
      return m;
    }
    function loops(L, t) {
      const still = rm ? 0 : 1;
      for (const o of L.OBJ) {
        if (o.spin) o.dr[1] = t * o.spin * still;
        if (o.roll) o.dr[2] = -t * o.roll * still;
        if (o.pop2 != null) {
          const u = rm ? 0.5 : (t * 0.5 + o.pop2 / 5) % 1;
          o.dt[1] = Math.sin(Math.PI * Math.min(1, u * 2.2)) * 0.05;
          o.dr[2] = u * 3;
        }
        if (o.bob) o.dt[1] = Math.sin(t * 2) * 0.01 * still;
        if (o.swing) o.dr[2] = Math.sin(t * 1.25) * 0.045 * still;
        if (o.tilt) o.dr[2] = Math.sin(t * 0.9 + o.t[0] * 9) * 0.025 * still;
        if (o.breathe) {
          const b = Math.sin(t * 1.5) * still;
          o.ds[1] = 1 + b * 0.035;
          o.ds[0] = 1 - b * 0.012;
        }
        if (o.sway != null) {
          o.dr[0] = Math.sin(t * 1.7 + o.sway * 0.8) * 0.07 * still;
          o.dr[2] = o.r[2] ? Math.sin(t * 1.3 + o.sway) * 0.06 * still : 0;
        }
        if (o.flutter) o.dr[2] = Math.sin(t * 2.3 + o.t[0] * 20) * 0.09 * still;
        if (o.drift) o.dt[0] = Math.sin(t * 0.35 + o.t[0] * 3) * 0.035 * still;
        if (o.windrift) o.dt[0] = Math.sin(t * 0.5) * 0.03 * still;
        if (o.treesway) o.dr[2] = Math.sin(t * 1.1 + o.t[0] * 4) * 0.04 * still;
        if (o.wave) {
          o.dr[1] = Math.sin(t * 3.2) * 0.35 * still;
          o.ds[0] = 1 - Math.abs(Math.sin(t * 3.2)) * 0.12 * still;
        }
        if (o.blink) o.ds[0] = o.ds[1] = rm || Math.sin(t * 3.5) > -0.4 ? 1 : 0.0001;
        if (o.glow) o.em = 0.8 + 0.25 * Math.sin(t * 1.8) * still;
        if (o.lantern) o.em = 1.5 + 0.35 * Math.sin(t * 2.7) * still + 0.15 * Math.sin(t * 7.1) * still;
        if (o.puff) o.dr[1] = Math.sin(t * 0.8) * 0.25 * still;
        if (o.bridge) {
          o.dr[2] = Math.sin(t * 1.4) * 0.012 * still;
          o.dt[1] = Math.sin(t * 1.4 + 1) * 0.004 * still;
        }
        if (o.flyout != null) {
          const u = rm ? 0.3 : (t * 0.22 + o.flyout / 3) % 1,
            d = o.fdir || [-1, 1, 1];
          // story accents stay close to their world instead of drifting outside the letter
          o.dt[0] = d[0] * u * 0.12;
          o.dt[1] = d[1] * u * 0.18;
          o.dt[2] = d[2] * u * 0.22;
          o.dr[2] = o.r[2] + u * 1.3 * (o.flyout % 2 ? 1 : -1);
          o.dr[0] = Math.sin(u * 6) * 0.2;
          const f = Math.sin(Math.PI * u) * 1.05;
          o.ds = [f, f, f];
        }
        if (o.film2 != null && L.film2) {
          const n = L.film2.length,
            u = ((o.film2 / 8 + (rm ? 0 : t * 0.06)) % 1) * (n - 1),
            i = Math.floor(u),
            fr = u - i,
            p = L.film2[i],
            q = L.film2[Math.min(n - 1, i + 1)];
          o.t = [p[0] + (q[0] - p[0]) * fr, p[1] + (q[1] - p[1]) * fr, p[2] + (q[2] - p[2]) * fr];
          o.r[2] = Math.atan2(q[1] - p[1], q[0] - p[0]);
          const e = Math.min(1, u / 2, (n - 1 - u) / 2);
          o.ds = [e, e, e];
        }
        if (o.needle) o.dr[1] = Math.sin(t * 1.1) * 0.6 * still + Math.sin(t * 3.3) * 0.12 * still;
        if (o.settle) o.dt[1] = (1 - sg(L.prog, 0.62, 1)) * 0.04;
        if (o.clap) {
          const c = (t * 0.6) % 1;
          o.dr[2] = rm ? 0.35 : c < 0.08 ? 0.35 * (1 - c / 0.08) : c < 0.6 ? 0 : 0.35 * sm((c - 0.6) / 0.3);
        }
        if (o.note != null) {
          const u = rm ? 0.5 : (t * 0.32 + o.note / 3) % 1;
          o.dt[0] = Math.sin(u * 6.28 + o.note * 2) * 0.03 + o.note * 0.035;
          o.dt[1] = u * 0.3;
          o.dt[2] = 0.04;
          const f = Math.sin(Math.PI * u);
          o.ds = [f, f, f];
          o.dr[2] = Math.sin(u * 6.28) * 0.25;
        }
        if (o.steam != null) {
          const u = rm ? 0.4 : (t * 0.45 + o.steam / 3) % 1;
          o.dt[1] = u * 0.12;
          o.dt[0] = Math.sin(u * 5 + o.steam) * 0.01;
          const f = Math.sin(Math.PI * u);
          o.ds = [f, f, f];
        }
        if (o.travel && L.travel) {
          const u = rm ? 0.5 : (t * 0.22) % 1,
            { A, B } = L.travel;
          o.t[0] = B[0] + (A[0] - B[0]) * u;
          o.t[1] = B[1] + (A[1] - B[1]) * u + 0.01 + Math.abs(Math.sin(u * Math.PI * 6)) * 0.02;
          const f = Math.sin(Math.PI * u);
          o.ds = [f, f, f];
          L.lampPos = o;
        }
        if (o.film != null && L.film) {
          const n = L.film.length,
            u = ((o.film / (o.nf || 9) + (rm ? 0 : t * 0.04)) % 1) * (n - 1),
            i = Math.floor(u),
            fr = u - i,
            p = L.film[i],
            q = L.film[Math.min(n - 1, i + 1)];
          o.t[0] = p[0] + (q[0] - p[0]) * fr;
          o.t[1] = p[1] + (q[1] - p[1]) * fr;
          o.r[2] = Math.atan2(q[1] - p[1], q[0] - p[0]);
        }
      }
      if (L.flashObj) {
        const f = sg(L.prog, 0.86, 0.92) * (1 - sg(L.prog, 0.92, 1));
        L.flashObj.em = 6 * f * (L.active ? 1 : 0);
      }
    }
    function drawL(L, now, t) {
      const p = L.prog,
        W = L.W,
        DEP = L.cfg.DEP;
      loops(L, t);
      const depth = 0.03 + 0.97 * sm(sg(p, 0, 0.42)),
        turn = sm(sg(p, 0.18, 0.78)),
        grow = sm(sg(p, 0.1, 0.8)),
        lift = (sm(sg(p, 0, 0.6)) * 10) / ppu;
      const G = M.mul(
        M.t((L.cx - cw / 2) / ppu - 0.02 * turn, -(L.cy - ch / 2) / ppu + lift, 0),
        M.mul(
          M.s(1 + 0.06 * grow, 1 + 0.06 * grow, 1 + 0.06 * grow),
          M.mul(
            M.rx((L.cfg.rx ?? 0.1) * turn),
            M.mul(M.ry((L.cfg.ry ?? 0.2) * turn), M.mul(M.s(1, 1, depth), M.t(-W / 2, -0.5, DEP / 2))),
          ),
        ),
      );
      const hw = cw / 2 / ppu,
        hh = ch / 2 / ppu,
        VP = M.ortho(-hw, hw, -hh, hh, -6, 6),
        E = L.cfg.ext || 1;
      const ctr = M.ap(G, [W / 2, 0.5, -DEP / 2]),
        LV = M.look([ctr[0] + key3[0] * 3, ctr[1] + key3[1] * 3, ctr[2] + key3[2] * 3], ctr, [0, 1, 0]),
        LVP = M.mul(M.ortho(-0.95 * E, 0.95 * E, -0.95 * E, 0.95 * E, 0.5, 6), LV);
      const items = L.OBJ.filter((o) => o.g && !(o.cap && p > 0.5))
        .map((o) => ({ o, m: worldOf(L, o, G, now) }))
        .sort((a, b) => (a.o.cap ? 1 : 0) - (b.o.cap ? 1 : 0));
      gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
      gl.viewport(0, 0, SM, SM);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.useProgram(P2.p);
      gl.uniformMatrix4fv(P2.u.uLVP, false, LVP);
      for (const { o, m } of items) {
        if (o.cap) continue;
        gl.uniformMatrix4fv(P2.u.uM, false, m);
        gl.bindVertexArray(o.g.vao);
        gl.drawElements(gl.TRIANGLES, o.g.n, gl.UNSIGNED_INT, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(P1.p);
      gl.uniformMatrix4fv(P1.u.uVP, false, VP);
      gl.uniformMatrix4fv(P1.u.uLVP, false, LVP);
      gl.uniform3fv(P1.u.uKey, key3);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shTex);
      gl.uniform1i(P1.u.uSh, 0);
      const lampOn = sg(p, 0.5, 1) * (1 + 0.1 * Math.sin(t * 2.6) * (rm ? 0 : 1)),
        src = L.lampPos || L.lamp,
        lampW = src ? M.ap(worldOf(L, src, G, now), [0, 0, 0]) : [0, 0, 0];
      gl.uniform3fv(P1.u.uPL, lampW);
      gl.uniform1f(P1.u.uPLI, src ? 1.8 * lampOn : 0);
      const a3 = sm(sg(p, 0, 0.1)),
        flat = 1 - sm(sg(p, 0.12, 0.55)),
        warm = sm(sg(p, 0.18, 0.62));
      L.btn.style.opacity = f(1 - a3);
      for (const { o, m } of items) {
        gl.uniformMatrix4fv(P1.u.uM, false, m);
        gl.uniformMatrix3fv(P1.u.uNM, false, M.nm(m));
        gl.uniform3fv(P1.u.uC, o.c30 ? o.c30.map((v, j) => v + (o.c3[j] - v) * warm) : o.c3);
        gl.uniform1f(P1.u.uFlat, o.flat ? flat : 0);
        gl.uniform1f(P1.u.uSpec, o.sp || 0);
        gl.uniform1f(P1.u.uEm, (o.em || 0) * (o === L.lamp ? lampOn : 1));
        gl.uniform1f(P1.u.uAO, o.ao || 1);
        gl.uniform1f(P1.u.uTwo, o.two ? 1 : 0);
        const ca = o.cap ? 1 - sm(sg(p, 0.12, 0.42)) : o.fin ? sm(sg(p, o.fin[0], o.fin[1])) : 1;
        gl.depthMask(!o.cap);
        gl.uniform1f(P1.u.uA, a3 * ca);
        gl.bindVertexArray(o.g.vao);
        gl.drawElements(gl.TRIANGLES, o.g.n, gl.UNSIGNED_INT, 0);
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    }
    function frame(now) {
      raf3 = -1;
      if (introOn) introStep(now);
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      const t = now / 1000;
      let any = false;
      for (const L of LETTERS) {
        L.prog = rm ? (L.active ? 1 : 0) : ease(L.prog + (L.active ? dt / (L.dIn || IN) : -dt / (L.dOut || OUTT)));
        if (L.prog <= 0 && !L.active) L.btn.style.opacity = '';
        else any = true;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!any) {
        host.classList.remove('d3on');
        last = 0;
        raf3 = 0;
        return;
      }
      for (const L of LETTERS) if (L.prog > 0) drawL(L, now, t);
      raf3 = requestAnimationFrame(frame);
    }
    function setActive(L, on) {
      if (on === L.active) return;
      L.active = on;
      if (on) {
        if (!LETTERS.some((x) => x.prog > 0)) measure();
        ensure(L);
        host.classList.add('d3on');
      }
      if (!raf3) {
        last = 0;
        raf3 = requestAnimationFrame(frame);
      }
    }

    // each letter's "on" class is its switch: hover, focus, tap and the finger scrub all set it
    let locked = null,
      wasLocked = null,
      lastTouch = false;
    for (const L of LETTERS)
      new MutationObserver(() => {
        const on = L.btn.classList.contains('on');
        if (locked === L && !on) {
          L.btn.classList.add('on');
          return;
        }
        setActive(L, on);
      }).observe(L.btn, { attributes: true, attributeFilter: ['class'] });
    addEventListener(
      'pointerdown',
      (e) => {
        lastTouch = e.pointerType === 'touch';
        wasLocked = locked;
        if (lastTouch && locked && !e.target.closest('.name .l')) {
          const L = locked;
          locked = null;
          L.btn.classList.remove('on');
        }
      },
      true,
    );
    // on touch screens a tap opens a letter's world and keeps it open until the next tap
    host.addEventListener(
      'click',
      (e) => {
        const L = LETTERS.find((x) => x.btn === e.target);
        if (!L || !lastTouch) return;
        e.stopPropagation();
        if (wasLocked === L) {
          locked = null;
          L.btn.classList.remove('on');
        } else {
          if (locked) {
            const o = locked;
            locked = null;
            o.btn.classList.remove('on');
          }
          locked = L;
          L.btn.classList.add('on');
        }
      },
      true,
    );
    new ResizeObserver(() => {
      if (!LETTERS.some((x) => x.prog > 0)) measure();
    }).observe(host);
    // opening wave: D to H grow into their worlds one after another, then fold back in the same order, so the name reads as something to play with.
    // it is paced by each letter's own progress (not a clock), so it stays even on slow devices
    let introOn = false,
      introPh = 0,
      introHold = 0;
    const HOLD = 700;
    const endIntro = () => {
      if (!introOn) return;
      introOn = false;
      for (const L of LETTERS) {
        L.dIn = L.dOut = 0;
        if (!L.btn.classList.contains('on')) setActive(L, false);
      }
    };
    const runIntro = () => {
      if (rm || !host.isConnected) return;
      introOn = true;
      introPh = 0;
      LETTERS.forEach((L) => {
        L.dIn = 1.05;
        L.dOut = 0.95;
      });
      setActive(LETTERS[0], true);
    };
    function introStep(now) {
      const n = LETTERS.length;
      if (introPh === 0) {
        for (let i = 1; i < n; i++) if (!LETTERS[i].active && LETTERS[i - 1].prog > 0.26) setActive(LETTERS[i], true);
        if (LETTERS[n - 1].prog >= 1) {
          introPh = 1;
          introHold = now;
        }
      } else if (introPh === 1) {
        if (now - introHold > HOLD) {
          introPh = 2;
          setActive(LETTERS[0], false);
        }
      } else {
        for (let i = 1; i < n; i++)
          if (LETTERS[i].active && !LETTERS[i - 1].active && LETTERS[i - 1].prog < 0.74) setActive(LETTERS[i], false);
        if (LETTERS.every((L) => !L.active && L.prog <= 0)) {
          introOn = false;
          LETTERS.forEach((L) => {
            L.dIn = L.dOut = 0;
          });
        }
      }
    }
    // any hover or touch on the name hands control straight back to the visitor
    host.addEventListener('pointerover', endIntro);
    host.addEventListener('pointerdown', endIntro, true);
    addEventListener('wheel', endIntro, { passive: true });
    addEventListener('keydown', endIntro);
    // wait for Archivo itself (not just fonts.ready), so the letters are traced from the real glyphs
    (document.fonts
      ? document.fonts
          .load("900 100px Archivo")
          .catch(() => {})
          .then(() => document.fonts.ready)
      : Promise.resolve()
    ).then(() => {
      measure();
      LETTERS.forEach(ensure);
      setTimeout(runIntro, 900);
    });
  }
}
