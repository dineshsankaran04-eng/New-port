/* the name's letters: hover, tap, focus and a finger scrub all toggle the "on" class that grows a letter's 3D world */
const NOTE = [
  'design starts with a curve',
  'a painter first',
  'music is always on',
  'one more film, always',
  'Chennai, since 1999',
  'I build my own products',
];
const timers = [];
letters.forEach((b, i) => {
  b.setAttribute('aria-label', `${'DINESH'[i]}: ${NOTE[i]}`);
  b.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') b.classList.add('on');
  });
  b.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') b.classList.remove('on');
  });
  b.addEventListener('click', () => {
    b.classList.add('on');
    clearTimeout(timers[i]);
    timers[i] = setTimeout(() => {
      if (!b.matches(':hover')) b.classList.remove('on');
    }, 1400);
  });
  b.addEventListener('focus', () => b.classList.add('on'));
  b.addEventListener('blur', () => b.classList.remove('on'));
});
// touch: drag a finger along the name to scrub through the letters
const nameEl = $('#name');
let scrub = false,
  st = 0;
const only = (el) => letters.forEach((l) => l.classList.toggle('on', l === el));
const pick = (e) => {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  only(el && el.closest('.l'));
};
nameEl.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  clearTimeout(st);
  scrub = true;
  pick(e);
});
nameEl.addEventListener('pointermove', (e) => {
  if (scrub && e.pointerType === 'touch') pick(e);
});
addEventListener('pointerup', () => {
  if (!scrub) return;
  scrub = false;
  clearTimeout(st);
  st = setTimeout(() => only(null), 1600);
});
addEventListener('pointercancel', () => {
  if (scrub) {
    scrub = false;
    st = setTimeout(() => only(null), 1200);
  }
});
