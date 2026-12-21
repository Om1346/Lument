import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { rackSVG, plantSVG, mannequinSVG } from './props.js';

gsap.registerPlugin(ScrollTrigger);
// 2D transforms by default, so GSAP never silently promotes the zooming camera to a GPU layer.
// Elements that should be layers (the sideways-sliding shop floor) say so in CSS.
gsap.config({ force3D: false });

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const root = document.documentElement;

/* -------------------------------------------------------------- opening hours (every mode) */
// Placeholder hours. [open, close] in decimal hours, null = closed. Index = Date#getDay().
const HOURS = [[11, 16], null, [10, 18], [10, 18], [10, 19.5], [10, 18], [9.5, 17.5]];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmt = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

function openState(now = new Date()) {
  const day = now.getDay();
  const t = now.getHours() + now.getMinutes() / 60;
  const today = HOURS[day];
  if (today && t >= today[0] && t < today[1]) return { open: true, text: `Open now · closes at ${fmt(today[1])}` };
  for (let i = 0; i < 7; i++) {
    const d = (day + i) % 7;
    const h = HOURS[d];
    if (!h) continue;
    if (i === 0 && t < h[0]) return { open: false, text: `Closed now · opens today at ${fmt(h[0])}` };
    if (i > 0) return { open: false, text: `Closed now · opens ${i === 1 ? 'tomorrow' : DAYS[d]} at ${fmt(h[0])}` };
  }
  return { open: false, text: 'Closed now' };
}

function paintHours() {
  const s = openState();
  $('.visit__status').textContent = s.text;
  $('.visit__state').textContent = s.open ? 'Open' : 'Closed';
  $('.visit__board').classList.toggle('is-closed', !s.open);
  $('.door__sign').textContent = s.open ? 'Open' : 'Closed';
  const day = new Date().getDay();
  $$('.hours tr').forEach((tr) => tr.classList.toggle('is-today', Number(tr.dataset.day) === day));
}
paintHours();
setInterval(paintHours, 60_000);

/* -------------------------------------------------------------- motion or not */
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
reduceMQ.addEventListener('change', () => location.reload());
const forceStatic = import.meta.env.DEV && new URLSearchParams(location.search).has('static');
if (!reduceMQ.matches && !forceStatic) startMotion();

function startMotion() {
  root.classList.add('motion');
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ---------------- Lenis: one smooth-scroll system, feeding ScrollTrigger */
  const lenis = new Lenis({ lerp: 0.09, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  /* ---------------- geometry: everything is measured in pixels and handed to CSS */
  const geo = {};
  const STATIONS = $$('.station');
  const N = STATIONS.length;

  function measure() {
    const W = root.clientWidth;
    const H = window.innerHeight;
    const m = Math.min(W, H);
    const lp = 0.34 * m;
    const mp = 0.1 * m;
    const rp = 0.34 * m;
    const dw = Math.min(0.42 * W, 0.36 * H);
    const dh = dw / 0.44;
    const riser = 0.2 * m;
    const G = H + riser;
    const x1 = W + mp;
    const x2 = x1 + dw;
    const xe = x2 + rp;
    Object.assign(geo, { W, H, m, lp, mp, rp, dw, dh, riser, G, x1, x2, xe });

    const vars = { W, H, m, lp, mp, rp, dw, dh, riser, G, x1, x2, xe };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--${k}`, `${v}px`);

    // Camera framing for the storefront. Wide screens leave the left side for the caption.
    const rx0 = -lp - 0.12 * m;
    const rx1 = xe + 0.12 * m;
    const ry0 = -0.62 * m;
    const ry1 = G + 0.3 * m;
    const rw = rx1 - rx0;
    const rh = ry1 - ry0;
    const wide = W / H >= 1.2;
    const s = Math.min((W * (wide ? 0.6 : 0.94)) / rw, (H * (wide ? 0.86 : 0.8)) / rh);
    geo.fit = {
      scale: s,
      x: wide ? W * 0.97 - rw * s - rx0 * s : (W - rw * s) / 2 - rx0 * s,
      y: wide ? (H - rh * s) / 2 - ry0 * s : H * 0.06 - ry0 * s,
    };

    // The widest view the camera ever has is the storefront framing: every other camera state
    // (template close-up, door push, and the in-betweens) sits inside it. Scenery stops there,
    // so the camera's layer stays a sane size for the GPU.
    const f = geo.fit;
    const vx0 = -f.x / f.scale;
    const vx1 = (W - f.x) / f.scale;
    const vy0 = -f.y / f.scale;
    const vy1 = (H - f.y) / f.scale;
    const pad = 0.06 * (vx1 - vx0);
    const bounds = { bx0: Math.min(vx0 - pad, -lp), bx1: Math.max(vx1 + pad, xe), by0: vy0 - pad, by1: vy1 + pad };
    for (const [k, v] of Object.entries(bounds)) root.style.setProperty(`--${k}`, `${v}px`);

    // Camera push through the door.
    const cx = x1 + dw / 2;
    const cy = G - dh * 0.55;
    const sd = Math.max(W / (dw * 0.92), H / (dh * 0.97)) * 1.2;
    geo.dolly = { scale: sd, x: W / 2 - cx * sd, y: H / 2 - cy * sd };

    // Template's own scroll length inside the window.
    geo.tplTravel = Math.max(0, $('.tpl').offsetHeight - H);

    // Shop floor.
    geo.sw = W;
    geo.track = N * geo.sw;
    geo.pan = geo.track - W;
    geo.rackW = W + geo.pan * 1.3;
    geo.frontW = W + geo.pan * 1.85;
    const inside = $('.scene--inside');
    inside.style.setProperty('--sw', `${geo.sw}px`);
    inside.style.setProperty('--track', `${geo.track}px`);
  }

  function dressTheShop() {
    const racks = $('.layer--racks');
    const front = $('.layer--front');
    const lamps = $('.lamps');
    racks.style.width = `${geo.rackW}px`;
    front.style.width = `${geo.frontW}px`;

    let html = '';
    const rackCount = Math.ceil(N * 1.7);
    for (let i = 0; i < rackCount; i++) {
      const x = (i + 0.35) * (geo.rackW / rackCount) + ((i * 37) % 23) - 11;
      html += `<div class="rack" style="left:${x}px">${rackSVG(i * 97 + 13)}</div>`;
    }
    racks.innerHTML = html;

    html = '';
    const frontCount = N + 1;
    for (let i = 0; i < frontCount; i++) {
      const x = (i + 0.7) * (geo.frontW / frontCount);
      html += `<div class="plant" style="left:${x}px">${i % 2 ? mannequinSVG(i * 31 + 7) : plantSVG(i * 53 + 3)}</div>`;
    }
    front.innerHTML = html;

    html = '';
    for (let i = 0; i < N * 2; i++) {
      html += `<i class="pendant" style="left:${(i + 0.5) * (geo.sw / 2)}px"></i>`;
    }
    lamps.innerHTML = html;
  }

  /* ---------------- the film */
  let ctx;
  let master;

  function build() {
    measure();
    dressTheShop();

    ctx = gsap.context(() => {
      const H = geo.H;
      const u = (px) => px / H; // timeline units = viewport heights of scroll

      // Phase lengths
      const A = Math.max(0.6, u(geo.tplTravel)); // scroll through the template, 1:1 with the page
      const HOLD = 0.2;
      const B = 1.6; // camera pulls back: the template is the shop window
      const C = 1.1; // lights come on
      const D = 0.5; // read the caption
      const E = 1.6; // push through the door
      const F = 0.7; // step inside
      const G = (N - 1) * 1.0; // walk the shop floor
      const TAIL = 0.35;
      const total = A + HOLD + B + C + D + E + F + G + TAIL;

      const tB = A + HOLD;
      const tC = tB + B;
      const tD = tC + C;
      const tE = tD + D;
      const tF = tE + E;
      const tG = tF + F;

      // Initial states
      gsap.set('.camera', { x: 0, y: 0, scale: 1 });
      // While the camera sits at scale 1, the template is its own small GPU layer, so the first
      // scroll only moves pixels instead of repainting the whole screen every frame.
      // Dropped again when the camera starts to zoom (see B), where a fixed-scale layer is the problem.
      gsap.set('.tpl', { willChange: 'transform' });
      // While only the template is on screen, the storefront isn't drawn at all.
      gsap.set('.facade', { display: 'none' });
      gsap.set('.scene--inside', { autoAlpha: 0 });
      gsap.set('.site-head', { autoAlpha: 0, y: -12 });
      gsap.set('.rail', { autoAlpha: 0 });
      gsap.set('.frame', { autoAlpha: 0 });
      gsap.set('.caption', { autoAlpha: 0, y: 28 });

      master = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: '.stage__pin',
          start: 'top top',
          end: () => `+=${total * H}`,
          pin: true,
          scrub: true,
          anticipatePin: 1,
        },
      });

      master.addLabel('online', 0);

      // A — the page scrolls normally inside the template
      master.to('.tpl', { y: -geo.tplTravel, duration: A }, 0);
      master.addLabel('arrivals', A * 0.75);

      // B — pull back. The website becomes the lit shop window of the Mumbai studio.
      master
        .set('.facade', { display: 'block' }, tB)
        .set('.tpl', { willChange: 'auto' }, tB)
        .to('.camera', { ...geo.fit, duration: B, ease: 'power2.inOut' }, tB)
        .to('.frame', { autoAlpha: 1, duration: B * 0.15 }, tB)
        .to('.rail', { autoAlpha: 1, duration: B * 0.25 }, tB + B * 0.7)
        .to('.window__glass', { opacity: 1, duration: B * 0.5 }, tB + B * 0.45)
        .to('.site-head', { autoAlpha: 1, y: 0, duration: B * 0.25, ease: 'power2.out' }, tB + B * 0.7);

      // C — lights on: awning unrolls, sign flickers on, lamps glow, caption arrives
      master
        .to('.awning__cloth', { scaleY: 1, duration: C * 0.55, ease: 'power2.out' }, tC)
        .to('.night', { opacity: 0.2, duration: C * 0.6, ease: 'power1.inOut' }, tC + C * 0.1)
        .to('.fascia__glow', { keyframes: { opacity: [0, 0.7, 0.15, 0.85, 0.4, 1] }, duration: C * 0.45 }, tC + C * 0.15)
        .to('.lamp__cone', { opacity: 1, duration: C * 0.3, stagger: C * 0.08, ease: 'power1.out' }, tC + C * 0.3)
        .to('.shade', { opacity: 1, duration: C * 0.35 }, tC + C * 0.4)
        .to('.caption', { autoAlpha: 1, y: 0, duration: C * 0.35, ease: 'power2.out' }, tC + C * 0.5);
      master.addLabel('lane', tC + C * 0.85);

      // E — the caption steps aside, the door opens, the camera walks in
      master
        .to('.caption', { autoAlpha: 0, y: -18, duration: E * 0.18, ease: 'power1.in' }, tE)
        .to('.shade', { opacity: 0, duration: E * 0.2 }, tE)
        .to('.camera', { ...geo.dolly, duration: E, ease: 'power2.in' }, tE)
        // Seen head-on, a door swinging inward narrows towards its hinge: 2D scaleX, no 3D layer.
        .to('.door__leaf', { scaleX: 0.1, duration: E * 0.5, ease: 'power1.inOut' }, tE + E * 0.2)
        .to('.veil', { opacity: 1, duration: E * 0.22, ease: 'power1.in' }, tE + E * 0.78);

      // F — inside: swap scenes under the veil, then let the room settle into view
      master
        .set('.scene--street', { autoAlpha: 0 }, tF)
        .set('.scene--inside', { autoAlpha: 1 }, tF)
        .fromTo('.scene--inside', { scale: 1.08 }, { scale: 1, duration: F, ease: 'power2.out' }, tF)
        .to('.veil', { opacity: 0, duration: F * 0.7, ease: 'power1.out' }, tF);

      // G — walk the shop floor. Three depths move at three speeds.
      master
        .to('.layer--wall', { x: -geo.pan, duration: G }, tG)
        .to('.layer--racks', { x: -(geo.rackW - geo.W), duration: G }, tG)
        .to('.layer--front', { x: -(geo.frontW - geo.W), duration: G }, tG);
      master.addLabel('inside', tG);

      // Each photo drifts inside its frame as the station passes the centre.
      const q = 1 / (N - 1); // one station, in pan progress
      STATIONS.forEach((station, i) => {
        const pc = i * q; // progress at which this station is centred
        const p0 = Math.max(0, pc - q);
        const p1 = Math.min(1, pc + q);
        const val = (p) => 6 - (12 * (p - (pc - q))) / (2 * q);
        master.fromTo(
          $('img', station),
          { xPercent: val(p0) },
          { xPercent: val(p1), duration: (p1 - p0) * G },
          tG + p0 * G,
        );
        master.addLabel(station.dataset.station, tG + pc * G);
      });

      // The fitting-room curtain draws back as you arrive.
      const lastP = (N - 1) * q;
      master.to('.curtain', { scaleX: 0.06, duration: q * 0.6 * G, ease: 'power1.inOut' }, tG + (lastP - q * 0.7) * G);

      master.to({}, { duration: TAIL }, tG + G);
      geo.insideFrom = tF;
      geo.insideTo = total;
      // Chapters of the film, for the ?perf frame meter.
      geo.phases = [
        ['Template', 0],
        ['Pull back', tB],
        ['Storefront', tC],
        ['Door', tE],
        ['Shop floor', tF],
      ];

      /* -------- the counter: a receipt prints as you scroll */
      gsap.fromTo(
        '.receipt',
        { clipPath: 'inset(0% 0% 100% 0%)', y: -36 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          y: 0,
          ease: 'none',
          scrollTrigger: { trigger: '.till', start: 'top 70%', end: 'bottom 80%', scrub: true },
        },
      );
      gsap.from('.counter__copy > *', {
        y: 24,
        autoAlpha: 0,
        stagger: 0.08,
        ease: 'none',
        scrollTrigger: { trigger: '.counter', start: 'top 85%', end: 'top 45%', scrub: true },
      });

      /* -------- visit: the shop sign swings into place */
      gsap.fromTo(
        '.visit__sign',
        { rotation: 16 },
        {
          keyframes: { rotation: [16, -9, 5, -2, 0] },
          ease: 'none',
          scrollTrigger: { trigger: '.visit', start: 'top 95%', end: 'top 25%', scrub: true },
        },
      );
      gsap.from('.visit__copy > *, .hours', {
        y: 26,
        autoAlpha: 0,
        stagger: 0.07,
        ease: 'none',
        scrollTrigger: { trigger: '.visit', start: 'top 80%', end: 'top 35%', scrub: true },
      });

      /* -------- chapter rail */
      const fill = $('.rail__fill');
      const narrowMQ = window.matchMedia('(max-width: 760px)');
      const links = $$('.rail a');
      const marks = {};
      let current = '';
      ScrollTrigger.create({
        start: 0,
        end: 'max',
        onRefresh() {
          const st = master.scrollTrigger;
          const y = window.scrollY;
          marks.lane = st.labelToScroll('lane') - H * 0.6;
          marks.inside = st.labelToScroll('inside') - H * 0.6;
          marks.counter = $('#counter').getBoundingClientRect().top + y - H * 0.5;
          marks.visit = $('#visit').getBoundingClientRect().top + y - H * 0.5;
        },
        onUpdate(self) {
          const y = self.scroll();
          fill.style.transform = narrowMQ.matches ? `scaleX(${self.progress})` : `scaleY(${self.progress})`;
          let active = 'online';
          if (y >= marks.lane) active = 'lane';
          if (y >= marks.inside) active = 'inside';
          if (y >= marks.counter) active = 'counter';
          if (y >= marks.visit) active = 'visit';
          if (active === current) return;
          current = active;
          links.forEach((a) => a.classList.toggle('is-active', a.dataset.chapter === active));
          $('.rail').classList.toggle('is-done', active === 'visit');
        },
      });
    });
  }

  build();

  if (import.meta.env.DEV) {
    window.__lument = {
      lenis,
      seek(p) {
        const st = master.scrollTrigger;
        lenis.scrollTo(st.start + p * (st.end - st.start), { immediate: true, force: true });
      },
      label: (l) => lenis.scrollTo(master.scrollTrigger.labelToScroll(l), { immediate: true, force: true }),
    };
  }

  /* ---------------- pendant lamps sway with scroll speed */
  let pendants = $$('.pendant');
  let lastSway = 0;
  gsap.ticker.add(() => {
    // Only while the shop floor is on screen; elsewhere these writes are wasted style work.
    const t = master.time();
    if (t < geo.insideFrom || t >= geo.insideTo) return;
    const target = gsap.utils.clamp(-10, 10, -lenis.velocity * 0.35);
    if (Math.abs(target - lastSway) < 0.05) return;
    lastSway += (target - lastSway) * 0.12;
    for (const p of pendants) p.style.transform = `rotate(${lastSway}deg)`;
  });

  /* ---------------- ?perf: on-device frame meter (not downloaded otherwise) */
  if (new URLSearchParams(location.search).has('perf')) {
    let scrollingUntil = 0;
    lenis.on('scroll', () => {
      scrollingUntil = performance.now() + 150;
    });
    const getPhase = () => {
      const st = master.scrollTrigger;
      const y = lenis.scroll;
      if (y > st.end) {
        return y >= $('#visit').getBoundingClientRect().top + y - geo.H * 0.5 ? 'Visit' : 'Counter';
      }
      const t = master.time();
      let name = geo.phases[0][0];
      for (const [n, start] of geo.phases) if (t >= start) name = n;
      return name;
    };
    import('./perf.js').then(({ startPerf }) =>
      startPerf({ getPhase, isScrolling: () => performance.now() < scrollingUntil }),
    );
  }

  /* ---------------- decode photos ahead of time */
  // The shop-floor photos sit in a hidden scene, so the browser would decode all five at the
  // moment you step through the door. Decode them while the page is idle instead.
  const predecode = async () => {
    for (const img of $$('.stage img')) {
      try {
        await img.decode();
      } catch {
        /* not loaded yet or failed: it decodes on first paint as usual */
      }
    }
  };
  const whenIdle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
  if (document.readyState === 'complete') whenIdle(predecode);
  else window.addEventListener('load', () => whenIdle(predecode), { once: true });

  /* ---------------- navigation: links jump to moments in the film */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const label = a.dataset.goto || (a.getAttribute('href') === '#arrivals' ? 'arrivals' : null);
    const st = master?.scrollTrigger;
    let target = null;
    if (label && st && label in master.labels) target = st.labelToScroll(label);
    else if (a.getAttribute('href') === '#top') target = 0;
    else {
      const el = document.querySelector(a.getAttribute('href'));
      if (el && !el.closest('.stage')) target = el;
    }
    if (target === null) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.6 });
  });

  /* ---------------- rebuild on real resizes, keeping your place in the film */
  function rebuild() {
    const st = master.scrollTrigger;
    const y = lenis.scroll;
    const inStage = y >= st.start && y <= st.end;
    const progress = st.progress;
    const afterBy = y - st.end;
    ctx.revert();
    build();
    pendants = $$('.pendant');
    ScrollTrigger.refresh();
    const nst = master.scrollTrigger;
    const next = inStage ? nst.start + progress * (nst.end - nst.start) : y > nst.end ? nst.end + afterBy : y;
    lenis.scrollTo(next, { immediate: true, force: true });
  }

  let lastW = root.clientWidth;
  let lastH = window.innerHeight;
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const w = root.clientWidth;
      const h = window.innerHeight;
      // Ignore the mobile address bar showing and hiding.
      if (w === lastW && Math.abs(h - lastH) < 140) return;
      lastW = w;
      lastH = h;
      rebuild();
    }, 180);
  });

  // Web fonts can change the template's height after first paint.
  document.fonts?.ready.then(() => {
    if (Math.abs($('.tpl').offsetHeight - geo.H - geo.tplTravel) > 2) rebuild();
  });
}
