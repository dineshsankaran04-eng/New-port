/* film grain: soft, normally distributed noise at roughly one screen pixel per grain */

(() => {
  const S = 256;
  let s = 11;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mk = (fn) => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d'),
      d = x.createImageData(S, S);
    for (let i = 0; i < d.data.length; i += 4) {
      const g = (R() + R() + R()) / 3,
        [r, gg, b, al] = fn(g);
      d.data[i] = r;
      d.data[i + 1] = gg;
      d.data[i + 2] = b;
      d.data[i + 3] = al;
    }
    x.putImageData(d, 0, 0);
    return c.toDataURL();
  };
  const sz = S * Math.max(0.6, 1 / (devicePixelRatio || 1)) * 1.1;
  const set = (id, url) => {
    const e = document.getElementById(id);
    e.style.backgroundImage = `url(${url})`;
    e.style.backgroundSize = sz + 'px';
  };
  set(
    'grS',
    mk((g) => {
      const v = Math.round(g * 255);
      return [v, v, v, 255];
    }),
  );
  set(
    'grL',
    mk((g) => [255, 244, 224, Math.round(Math.max(0, g - 0.5) * 2 * 255)]),
  );
  set(
    'grD',
    mk((g) => {
      const v = Math.round(255 - Math.max(0, 0.5 - g) * 2 * 200);
      return [v, v - 4, v - 8, 255];
    }),
  );
})();
