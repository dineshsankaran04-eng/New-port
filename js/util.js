/* shared helpers: tiny DOM shortcuts, easing, maths and SVG path builders */
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = { ink: '#1A1717', crim: '#D9143A', wine: '#5A1220', cream: '#F6D9A6', gold: '#F2B84B' };
const f = (n) => Math.round(n * 100) / 100;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const io = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const eout = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rd = (x, y, r, b = 0.62) =>
  `M${f(x)},${f(y - r)}Q${f(x + r * b)},${f(y - r * b)} ${f(x + r)},${f(y)}Q${f(x + r * b)},${f(y + r * b)} ${f(x)},${f(y + r)}Q${f(x - r * b)},${f(y + r * b)} ${f(x - r)},${f(y)}Q${f(x - r * b)},${f(y - r * b)} ${f(x)},${f(y - r)}Z`;
const spiral = (cx, cy, R, turns, dir) => {
  let d = '';
  for (let i = 0; i <= 26; i++) {
    const t = i / 26,
      a = dir * t * turns * Math.PI * 2 + 1;
    d += (i ? 'L' : 'M') + f(cx + Math.cos(a) * R * t) + ',' + f(cy + Math.sin(a) * R * t);
  }
  return d;
};
const spark = (x, y, s) =>
  `M${f(x)},${f(y - s)}Q${f(x)},${f(y)} ${f(x + s)},${f(y)}Q${f(x)},${f(y)} ${f(x)},${f(y + s)}Q${f(x)},${f(y)} ${f(x - s)},${f(y)}Q${f(x)},${f(y)} ${f(x)},${f(y - s)}Z`;
