/* ---------- works: open, switch, flip, close ---------- */
const deckEl = $('#deck'),
  big = $('#big'),
  flipper = $('#flipper'),
  bFront = $('#bFront'),
  bBack = $('#bBack'),
  dotsEl = $('#dots'),
  countEl = $('#count'),
  flipBtn = $('#flipBtn');
let openI = -1,
  flipDeg = 0,
  busy = false;
const handCards = () => $$('#hand .card'),
  cardOf = (i) => handCards().find((c) => +c.dataset.i === i);
dotsEl.innerHTML = P.map((p, i) => `<button data-i="${i}" aria-label="${esc(p.t)}">${IX[i]}</button>`).join('');
function fill(i) {
  bFront.innerHTML = frontHTML(i);
  bBack.innerHTML = backHTML(i);
  countEl.textContent = `${i + 1} / ${P.length}`;
  $$('#dots button').forEach((b) => b.setAttribute('aria-current', +b.dataset.i === i ? 'true' : 'false'));
  big.setAttribute('aria-label', `${P[i].t}, project ${i + 1} of ${P.length}`);
  setFlip(0, true);
}
function setFlip(d, instant) {
  flipDeg = d;
  if (instant) flipper.classList.add('nt');
  flipper.style.transform = `rotateY(${d}deg)`;
  if (instant) {
    void flipper.offsetWidth;
    flipper.classList.remove('nt');
  }
  const back = (d / 180) % 2 === 1;
  flipBtn.querySelector('span').textContent = back ? 'Flip back' : 'Flip card';
  bFront.inert = back;
  bBack.inert = !back;
}
const markGone = (i) => handCards().forEach((c) => c.classList.toggle('gone', +c.dataset.i === i));
const land = () => innerWidth > 720;
function fromTf(i) {
  const el = cardOf(i),
    r = el.getBoundingClientRect(),
    b = big.getBoundingClientRect(),
    hr = hand.getBoundingClientRect(),
    hs = hr.width / hand.offsetWidth;
  const L = land(),
    ch = el.offsetHeight * hs,
    cw = el.offsetWidth * hs,
    sc = L ? ch / b.width : cw / b.width,
    a = parseFloat(el.style.getPropertyValue('--a')) || 0;
  big.style.setProperty('--cvr', L ? '90deg' : '0deg');
  big.style.setProperty('--cvw', (L ? b.height : b.width) + 'px');
  big.style.setProperty('--cvh', (L ? b.width : b.height) + 'px');
  return `translate(${f(r.left + r.width / 2 - b.left - b.width / 2)}px,${f(r.top + r.height / 2 - b.top - b.height / 2)}px) rotate(${a + (L ? -90 : 0)}deg) scale(${sc.toFixed(4)})`;
}
function openDeck(i) {
  if (busy || cur < 0.97) return;
  if (openI >= 0) {
    go(i);
    return;
  }
  busy = true;
  openI = i;
  deckEl.hidden = false;
  fill(i);
  const from = fromTf(i);
  markGone(i);
  hand.classList.add('low');
  stage.classList.add('open');
  big.classList.add('anim');
  const d = rm ? 1 : 950;
  big.animate([{ transform: from }, { transform: 'none' }], { duration: d, easing: 'cubic-bezier(.22,.9,.24,1)' });
  flipper.animate(
    [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.2 }, { transform: 'rotateY(0deg)' }],
    { duration: d, easing: 'cubic-bezier(.5,0,.2,1)' },
  ).onfinish = () => {
    big.classList.remove('anim');
    busy = false;
    flipBtn.focus({ preventScroll: true });
  };
}
function closeDeck(instant) {
  if (openI < 0) return;
  const i = openI;
  openI = -1;
  const done = () => {
    deckEl.hidden = true;
    big.classList.remove('anim');
    stage.classList.remove('open');
    markGone(-1);
    busy = false;
    setFlip(0, true);
  };
  if (instant || rm) {
    hand.classList.remove('low');
    big.getAnimations().forEach((a) => a.cancel());
    done();
    return;
  }
  busy = true;
  hand.classList.add('nt');
  hand.classList.remove('low');
  const to = fromTf(i);
  hand.classList.add('low');
  void hand.offsetWidth;
  hand.classList.remove('nt');
  hand.classList.remove('low');
  big.classList.add('anim');
  const cur0 = flipDeg % 360;
  setFlip(cur0, true);
  const a = big.animate([{ transform: 'none' }, { transform: to }], {
    duration: 720,
    easing: 'cubic-bezier(.5,0,.3,1)',
    fill: 'forwards',
  });
  const fa = flipper.animate(
    [{ transform: `rotateY(${cur0}deg)` }, { transform: `rotateY(${cur0 === 180 ? 360 : 180}deg)` }],
    { duration: 720, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' },
  );
  a.onfinish = () => {
    a.cancel();
    fa.cancel();
    done();
    cardOf(i).focus({ preventScroll: true });
  };
}
function go(j, dir) {
  j = (j + P.length) % P.length;
  if (busy || openI < 0 || j === openI) return;
  dir = dir || (j > openI ? 1 : -1);
  busy = true;
  const out = big.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translateX(${-dir * 80}px) rotate(${-dir * 4}deg) scale(.95)`, opacity: 0 },
    ],
    { duration: rm ? 1 : 200, easing: 'ease-in', fill: 'forwards' },
  );
  out.onfinish = () => {
    openI = j;
    fill(j);
    markGone(j);
    const inn = big.animate(
      [
        { transform: `translateX(${dir * 80}px) rotate(${dir * 4}deg) scale(.95)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: rm ? 1 : 420, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    out.cancel();
    inn.onfinish = () => (busy = false);
  };
}
function flip() {
  if (busy || openI < 0) return;
  setFlip(flipDeg + 180);
}
handCards().forEach((c) => {
  let sx = null,
    sy = 0;
  c.addEventListener('pointerdown', (e) => {
    sx = e.clientX;
    sy = e.clientY;
  });
  c.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx,
      dy = e.clientY - sy;
    sx = null;
    if (dy < -24 || Math.hypot(dx, dy) < 10) openDeck(+c.dataset.i);
  });
  c.addEventListener('pointercancel', () => (sx = null));
  c.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openDeck(+c.dataset.i);
    }
  });
});
{
  let bx = null,
    by = 0;
  big.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    bx = e.clientX;
    by = e.clientY;
  });
  big.addEventListener('pointerup', (e) => {
    if (bx === null) return;
    const dx = e.clientX - bx,
      dy = e.clientY - by;
    bx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(openI + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  big.addEventListener('pointercancel', () => (bx = null));
}
$$('.arw').forEach((b) =>
  b.addEventListener('click', () => {
    const d = +b.dataset.dir;
    go(openI + d, d);
  }),
);
dotsEl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) go(+b.dataset.i);
});
flipBtn.addEventListener('click', flip);
$('#closeBtn').addEventListener('click', () => closeDeck());
deckEl.addEventListener('click', (e) => {
  if (e.target === deckEl) closeDeck();
});
big.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cs]');
  if (b) toast(`${b.dataset.cs} pages for ${P[openI].t} arrive in a later build.`);
});
addEventListener('keydown', (e) => {
  if (openI < 0 || !mnav.hidden) return;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    go(openI + 1, 1);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    go(openI - 1, -1);
  } else if (e.key === 'Escape') closeDeck();
  else if (e.key.toLowerCase() === 'f' && !e.target.closest('input,textarea')) flip();
});
