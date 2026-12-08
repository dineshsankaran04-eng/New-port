/* DK peek logo: choreography and interaction.

   One small state machine per logo:  idle -> opening -> peeking -> talking -> closing -> idle
   - Mouse (hover-capable, fine pointer): hover intent ~100 ms opens it (he peeks, but only speaks on a click);
     leaving closes it after ~150 ms.
   - Keyboard: focus opens it like hover, blur closes it.
   - Touch / pen: a tap opens it and he speaks; it closes by itself after a short hold. No CSS :hover is used,
     so nothing sticks on phones.
   - Click / Enter: keeps the anchor working. If the page already handles the link (data-go on the portfolio),
     that handler does the navigation; otherwise a link to the current page scrolls to the top and a link to
     another page navigates straight away, with no waiting on the animation.
   Every phase is a set of Web Animations, so a change of mind mid-way reverses the running set from where it is.
   With reduced motion the logo switches between its closed and open states with no movement. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const HOVER = matchMedia('(hover: hover) and (pointer: fine)');
  const T = { intent: 100, leave: 150, talkBeat: 140, touchHold: 3400 };
  const E = {
    tear: 'cubic-bezier(.76,0,.24,1)',
    out: 'cubic-bezier(.22,1,.36,1)',
    slip: 'cubic-bezier(.5,0,.9,.4)',
    back: 'cubic-bezier(.34,1.56,.64,1)',
    close: 'cubic-bezier(.55,0,.8,.25)',
    land: 'cubic-bezier(.2,.9,.3,1)',
  };
  // the tear as a 10-point outline: four points along the top edge, the tip (twice), four along the bottom.
  // Intermediate shapes are deliberately uneven, and the two edges move on different timings.
  const P = (pts) => `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
  const CLOSED = P([[0, 44], [20, 45], [40, 46], [49, 46.5], [56, 49], [55.7, 49.3], [49, 51], [40, 52.5], [20, 54.5], [0, 57]]);
  const TENSE = P([[0, 41.6], [20, 42.4], [40, 43.6], [50, 44.6], [60.5, 48.4], [60.2, 49.6], [50, 53.2], [40, 54.6], [20, 56.8], [0, 59.6]]);
  const RIP = P([[0, 15], [20, 11], [40, 20], [63, 27], [89, 40], [89, 57], [63, 64], [40, 70], [20, 75], [0, 80]]);
  const SHUT = P([[0, 26], [20, 23], [40, 29], [61, 34], [80, 44], [79.7, 53], [61, 57], [40, 60], [20, 62], [0, 64]]);
  const OPEN = P([[0, 0], [20, 0], [40, 0], [66, 0], [100, 28], [100, 72], [66, 100], [40, 100], [20, 100], [0, 100]]);
  const FACE_HIDDEN = 'translate3d(0,8%,0) scale(.985)';

  let uid = 0;

  function init(logo) {
    if (!logo || logo._dkPeek) return logo && logo._dkPeek;
    const tearIn = logo.querySelector('.tear-in'),
      img = logo.querySelector('img'),
      slit = logo.querySelector('.slit'),
      dk = logo.querySelector('.dk'),
      bubble = logo.querySelector('.bubble');
    if (!tearIn || !img || !slit || !dk || !bubble) return null;

    // unique filter id per instance, so several logos on one page never share or clash
    const filt = dk.querySelector('filter');
    if (filt) {
      const id = `${filt.id || 'inkEdge'}-${++uid}`;
      filt.id = id;
      dk.style.filter = `url(#${id})`;
    }
    img.draggable = false;

    const ac = new AbortController(),
      on = (t, ev, fn, o) => t.addEventListener(ev, fn, { signal: ac.signal, ...o });
    let state = 'idle',
      group = [],
      goal = 'closed',
      gen = 0,
      bub = null,
      bubGoal = false,
      hovered = false,
      focused = false,
      touchHeld = false,
      lastPointer = 'mouse';
    const timers = {};
    const later = (k, ms, fn) => {
      clearTimeout(timers[k]);
      timers[k] = setTimeout(fn, ms);
    };
    const clear = (...ks) => ks.forEach((k) => clearTimeout(timers[k]));
    const set = (s) => {
      state = s;
      logo.dataset.state = s;
    };
    logo.classList.add('is-live');
    set('idle');

    const anim = (el, kf, o) => el.animate(kf, { fill: 'both', ...o });
    const wantsOpen = () => hovered || focused || touchHeld;

    /* ---------- the tear ---------- */
    function openSet() {
      return [
        // 0-130 ms tension, 130-360 ms the tear rips (top edge leads, bottom lags), 360-600 ms it settles open
        anim(tearIn, [
          { clipPath: CLOSED, easing: 'cubic-bezier(.4,0,.6,1)' },
          { clipPath: TENSE, offset: 0.22, easing: E.tear },
          { clipPath: RIP, offset: 0.6, easing: E.out },
          { clipPath: OPEN },
        ], { duration: 600 }),
        // the closed slit stretches under the tension, then gives way as the real tear opens behind it
        anim(slit, [
          { transform: 'none', opacity: 1, easing: 'cubic-bezier(.3,0,.5,1)' },
          { transform: 'scale(1.02,1.7)', opacity: 1, offset: 0.5, easing: 'linear' },
          { transform: 'scale(1.05,2.6)', opacity: 0 },
        ], { duration: 260 }),
        // DK slips down behind the slit, leaning a hair as it goes
        anim(dk, [
          { transform: 'none', easing: E.slip },
          { transform: 'translateY(110%) rotate(-4deg)' },
        ], { duration: 250, delay: 20 }),
        // his face comes up from behind the edges and settles with the smallest overshoot
        anim(img, [
          { transform: FACE_HIDDEN, easing: E.out },
          { transform: 'translateY(-1.2%) scale(1.006)', offset: 0.62, easing: 'ease-in-out' },
          { transform: 'none' },
        ], { duration: 380, delay: 300 }),
      ];
    }
    function closeSet(lead) {
      // he retreats first, the edges come back together (bottom edge first this time), the slit settles,
      // and DK pops back up with a small overshoot
      return [
        anim(img, [
          { transform: 'none', easing: E.close },
          { transform: FACE_HIDDEN },
        ], { duration: 200, delay: lead }),
        anim(tearIn, [
          { clipPath: OPEN, easing: E.close },
          { clipPath: SHUT, offset: 0.55, easing: E.land },
          { clipPath: CLOSED },
        ], { duration: 300, delay: lead + 40 }),
        anim(slit, [
          { transform: 'scale(1.04,2.2)', opacity: 0, easing: 'ease-out' },
          { transform: 'scale(1,.86)', opacity: 1, offset: 0.55, easing: 'ease-in-out' },
          { transform: 'none', opacity: 1 },
        ], { duration: 220, delay: lead + 230 }),
        anim(dk, [
          { transform: 'translateY(110%) rotate(-4deg)', easing: E.back },
          { transform: 'none' },
        ], { duration: 380, delay: lead + 260 }),
      ];
    }
    // reverse the running set in place (works whichever way it is currently playing)
    const flip = (speed) => group.forEach((a) => (a.playbackRate = -Math.sign(a.playbackRate || 1) * speed));
    function cancelGroup() {
      group.forEach((a) => a.cancel());
      group = [];
    }
    // wait for the whole set to finish in whichever direction it ends up playing, then rest in `goal`
    function settle() {
      const g = ++gen;
      // read `finished` only once each animation is ready, so a set that was just reversed is not seen as done
      Promise.all(group.map((a) => a.ready.then(() => a.finished))).then(
        () => {
          if (g !== gen) return;
          if (goal === 'open') {
            logo.setAttribute('data-open', '');
            cancelGroup();
            set('peeking');
            if (bubGoal) later('talk', RM.matches ? 0 : T.talkBeat, talk); // he only speaks when clicked
          } else {
            logo.removeAttribute('data-open');
            cancelGroup();
            set('idle');
          }
        },
        () => {}, // cancelled: a newer set has taken over
      );
    }
    function open() {
      clear('close');
      if (state === 'opening' || state === 'peeking' || state === 'talking') return;
      goal = 'open';
      if (RM.matches) {
        cancelGroup();
        logo.setAttribute('data-open', '');
        set('peeking');
        if (bubGoal) talk();
        return;
      }
      if (state === 'closing' && group.length) {
        flip(1.25); // change of mind: play the retreat back out from where it is
      } else {
        cancelGroup();
        group = openSet();
      }
      set('opening');
      settle();
    }
    function close() {
      clear('talk', 'close');
      if (state === 'idle' || state === 'closing') return;
      goal = 'closed';
      const hadBubble = state === 'talking' || bubGoal;
      hush();
      if (RM.matches) {
        cancelGroup();
        logo.removeAttribute('data-open');
        set('idle');
        return;
      }
      if (state === 'opening' && group.length) {
        flip(1.6); // left before it finished opening: fold back from here
      } else {
        cancelGroup();
        logo.removeAttribute('data-open');
        group = closeSet(hadBubble ? 120 : 0); // let the bubble get swallowed first
      }
      set('closing');
      settle();
    }

    /* ---------- the speech bubble ---------- */
    function fitBubble() {
      // cap the width at the space left between the bubble's left edge and the viewport's right edge
      const r = logo.getBoundingClientRect(),
        u = r.height,
        left = r.right + u * 0.3,
        room = Math.floor(document.documentElement.clientWidth - left - 16);
      /* Never force a minimum width wider than the remaining viewport. */
      logo.style.setProperty('--bub-max', `${Math.max(0, room)}px`);
    }
    function talk() {
      if (state !== 'peeking' || !wantsOpen()) return;
      bubGoal = true;
      fitBubble();
      logo.setAttribute('data-talk', '');
      set('talking');
      if (RM.matches) return;
      if (bub && !bub._out && bub.playState === 'running') {
        bub.playbackRate = 1; // was being swallowed mid-entrance: carry on out instead
        return;
      }
      if (bub) bub.cancel();
      // out of his mouth, up over the tip of the tear, a little bigger than life, then settle
      bub = bubble.animate(
        [
          { opacity: 0, transform: 'translate(calc(var(--u)*-2.1),calc(-50% + var(--u)*.15)) scale(.08) rotate(-14deg)', easing: E.out },
          { opacity: 1, offset: 0.18 },
          { transform: 'translate(calc(var(--u)*-.7),calc(-50% - var(--u)*.55)) scale(.62) rotate(-7deg)', offset: 0.45 },
          { transform: 'translate(calc(var(--u)*.12),calc(-50% + var(--u)*.06)) scale(1.04) rotate(1.5deg)', offset: 0.72 },
          { transform: 'translate(calc(var(--u)*-.03),calc(-50% - var(--u)*.02)) scale(.99) rotate(-.4deg)', offset: 0.88 },
          { opacity: 1, transform: 'translateY(-50%)' },
        ],
        { duration: 640, easing: 'linear', fill: 'backwards' },
      );
    }
    function hush() {
      bubGoal = false;
      clear('talk');
      if (!logo.hasAttribute('data-talk')) return;
      const done = () => {
        logo.removeAttribute('data-talk');
        bub = null;
      };
      if (RM.matches) {
        if (bub) bub.cancel();
        done();
        return;
      }
      const b = bub;
      if (b && !b._out && b.playState === 'running') {
        b.playbackRate = -2.2; // swallowed mid-sentence: back the way it came
        b.ready.then(() => b.finished).then(() => bub === b && !bubGoal && (b.cancel(), done()), () => {});
        return;
      }
      if (b) b.cancel();
      // and back into the tear, quickly
      bub = bubble.animate(
        [
          { opacity: 1, transform: 'translateY(-50%)', easing: E.close },
          { opacity: 1, transform: 'translate(calc(var(--u)*-.55),calc(-50% - var(--u)*.4)) scale(.6) rotate(-6deg)', offset: 0.45 },
          { opacity: 0, transform: 'translate(calc(var(--u)*-2.1),calc(-50% + var(--u)*.15)) scale(.06) rotate(-14deg)' },
        ],
        { duration: 220, fill: 'forwards' },
      );
      const o = bub;
      o._out = true;
      o.finished.then(() => bub === o && !bubGoal && (o.cancel(), done()), () => {});
    }

    /* ---------- input ---------- */
    const fine = (e) => e.pointerType === 'mouse' && HOVER.matches;
    on(logo, 'pointerdown', (e) => (lastPointer = e.pointerType || 'mouse'));
    on(logo, 'pointerenter', (e) => {
      if (!fine(e)) return;
      hovered = true;
      clear('close', 'touch');
      if (state === 'idle' || state === 'closing') later('open', T.intent, open);
    });
    on(logo, 'pointerleave', (e) => {
      if (!fine(e)) return;
      hovered = false;
      clear('open');
      if (!focused && !touchHeld) later('close', T.leave, close);
    });
    on(logo, 'focus', () => {
      if (!logo.matches(':focus-visible')) return; // mouse/touch focus is handled by pointer input
      focused = true;
      clear('close');
      open();
    });
    on(logo, 'blur', () => {
      if (!focused) return;
      focused = false;
      if (!hovered && !touchHeld) later('close', T.leave, close);
    });
    on(logo, 'click', (e) => {
      // 1. the greeting: open now (no hover intent on a deliberate click) and let him speak
      const touch = e.detail > 0 && lastPointer !== 'mouse';
      if (touch || !HOVER.matches) {
        touchHeld = true;
        later('touch', T.touchHold, () => {
          touchHeld = false;
          if (!hovered && !focused) close();
        });
      }
      clear('open');
      bubGoal = true;
      if (state === 'peeking') talk();
      else open();
      lastPointer = 'mouse';

      // 2. the link: leave modified clicks and any page-level handler alone
      if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (logo.hasAttribute('data-go')) return; // the portfolio's nav.js routes this one
      const href = logo.getAttribute('href');
      if (!href) return;
      const to = new URL(href, location.href);
      const samePage = to.origin === location.origin && to.pathname === location.pathname && to.search === location.search;
      if (!samePage) return; // another page: let the browser navigate right away
      e.preventDefault();
      scrollTo({ top: 0, behavior: RM.matches ? 'auto' : 'smooth' });
      if (location.hash && to.hash !== location.hash) history.replaceState(null, '', to.pathname + to.search);
    });
    // back/forward cache: always come back closed
    on(window, 'pageshow', (e) => e.persisted && reset());
    const onMotion = () => reset();
    RM.addEventListener('change', onMotion);

    function reset() {
      Object.keys(timers).forEach((k) => clearTimeout(timers[k]));
      gen++;
      cancelGroup();
      if (bub) bub.cancel();
      bub = null;
      bubGoal = hovered = focused = touchHeld = false;
      logo.removeAttribute('data-open');
      logo.removeAttribute('data-talk');
      set('idle');
    }
    const api = {
      open,
      close,
      reset,
      get state() {
        return state;
      },
      destroy() {
        reset();
        ac.abort();
        RM.removeEventListener('change', onMotion);
        logo.classList.remove('is-live');
        delete logo.dataset.state;
        delete logo._dkPeek;
      },
    };
    logo._dkPeek = api;
    return api;
  }

  window.DKPeek = { init, initAll: (root = document) => [...root.querySelectorAll('.logo.peek')].map(init) };
  window.DKPeek.initAll();
})();
