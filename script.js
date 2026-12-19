/* ==========================================================================
   Jing Lyu — homepage interactions
   1. Smooth scrolling and the sticky nav
   2. Whales: one in the hero, one in the deep-blue Contact section
   3. Research background: polarization arrows switched by the cursor's "field"
   4. Small animated figures in the three research cards
   5. A note for visitors who open the browser console
   ========================================================================== */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mix = (c1, c2, t) => c1.map((v, i) => Math.round(v + (c2[i] - v) * t));

  // Palette (matches the :root tokens in style.css)
  const C = {
    inkSoft: [74, 70, 64],
    accent: [193, 79, 30],
    accentDeep: [138, 54, 19],
    nightSoft: [61, 74, 107],
    green: [52, 140, 96],
  };

  // Size a canvas to its CSS box at device-pixel resolution; returns [width, height] in CSS px
  function fitCanvas(canvas, ctx) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [w, h];
  }

  // Call fn(dt, now) every frame while it returns true and `el` is on screen.
  // Returns kick(), which (re)starts the loop.
  function animator(el, fn) {
    let raf = 0, last = 0, visible = true;
    const frame = now => {
      const dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      const again = fn(dt, now);
      raf = again && visible ? requestAnimationFrame(frame) : 0;
      if (!raf) last = 0;
    };
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    }).observe(el);
    return kick;
  }

  /* ------------------------------------------------------------------------
     1. Smooth scroll with offset for the sticky nav; nav turns solid on scroll
     ------------------------------------------------------------------------ */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const href = a.getAttribute('href');
      if (href === '#') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        const top = target.getBoundingClientRect().top + window.pageYOffset - 60;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  const nav = document.querySelector('.topnav');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 50);
  }, { passive: true });

  /* ------------------------------------------------------------------------
     2. Whales — swim across, turn around off-screen, sing now and then
     ------------------------------------------------------------------------ */
  const whales = [];

  function swim(ocean, opt) {
    const wrap = ocean.querySelector('.whale-wrap');
    const svg = wrap && wrap.querySelector('.whale');
    if (!svg) return;

    let W = 0, H = 0, w = 0, h = 0;
    const measure = () => {
      W = ocean.clientWidth; H = ocean.clientHeight;
      wrap.style.width = Math.round(Math.min(opt.maxW, Math.max(150, W * 0.2))) + 'px';
      w = wrap.offsetWidth; h = wrap.offsetHeight;
    };
    measure();

    const s = { dir: opt.dir, x: W * opt.x, baseY: H * opt.y - h / 2, t: 0, speed: 0, waitUntil: 0,
                nextSong: performance.now() + opt.firstSong };
    const setSpeed = () => { s.speed = Math.max(16, (W + w) / rand(50, 65)); };   // ~1 minute per crossing
    setSpeed();

    const place = (x, y, angle) => {
      wrap.style.transform =
        `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg) scaleX(${s.dir > 0 ? -1 : 1})`;
    };
    const sing = () => {
      svg.classList.remove('singing');
      void svg.getBoundingClientRect();   // restart the CSS animation
      svg.classList.add('singing');
    };
    whales.push({ sing });

    if (reduceMotion) {                   // no motion: a resting whale
      place(s.x, s.baseY, 0);
      wrap.classList.add('is-ready');
      return;
    }

    const A = 16, T = 9;                  // vertical drift amplitude (px) and period (s)
    const kick = animator(ocean, (dt, now) => {
      if (s.waitUntil) {
        if (now >= s.waitUntil) {         // re-enter from the other side, going the other way
          s.waitUntil = 0;
          s.dir = -s.dir;
          s.x = s.dir < 0 ? W + 20 : -w - 20;
          s.baseY = H * rand(opt.yMin, opt.yMax) - h / 2;
          setSpeed();
        }
        return true;
      }
      s.t += dt;
      s.x += s.dir * s.speed * dt;
      const phase = 2 * Math.PI * s.t / T;
      const y = s.baseY + A * Math.sin(phase);
      const vy = A * (2 * Math.PI / T) * Math.cos(phase);
      place(s.x, y, 0.45 * s.dir * Math.atan2(vy, s.speed) * 180 / Math.PI);

      const inView = s.x > -w * 0.3 && s.x < W - w * 0.7;
      if (inView && now >= s.nextSong) { sing(); s.nextSong = now + rand(7000, 13000); }
      if ((s.dir < 0 && s.x < -w - 40) || (s.dir > 0 && s.x > W + 40)) s.waitUntil = now + rand(3000, 8000);
      return true;
    });
    kick();
    requestAnimationFrame(() => wrap.classList.add('is-ready'));

    window.addEventListener('resize', () => {
      measure();
      s.baseY = Math.min(Math.max(s.baseY, 0), Math.max(H - h, 0));
    });
  }

  const heroOcean = document.querySelector('.hero-ocean');
  const deepOcean = document.querySelector('.contact-ocean');

  // The Contact whale is a copy of the hero whale, recoloured for the night-blue sea
  if (heroOcean && deepOcean) {
    const twin = heroOcean.querySelector('.whale-wrap').cloneNode(true);
    const grad = twin.querySelector('linearGradient');
    grad.id = 'whale-fill-deep';
    const [top, bottom] = grad.querySelectorAll('stop');
    top.setAttribute('stop-color', '#4a5a80');
    bottom.setAttribute('stop-color', '#29334f');
    deepOcean.appendChild(twin);
  }
  if (heroOcean) swim(heroOcean, { dir: -1, x: 0.62, y: 0.62, yMin: 0.18, yMax: 0.72, maxW: 260, firstSong: 2500 });
  if (deepOcean) swim(deepOcean, { dir: 1, x: 0.06, y: 0.74, yMin: 0.3, yMax: 0.82, maxW: 210, firstSong: 4000 });

  /* ------------------------------------------------------------------------
     3. Research background — a ferroelectric domain pattern.
        The cursor acts as a point charge: nearby dipoles turn to follow its
        field, and where the field is strong they switch to the nearest allowed
        axis and stay there after the cursor leaves (remanent polarization).
     ------------------------------------------------------------------------ */
  (() => {
    const section = document.querySelector('#research');
    const canvas = section && section.querySelector('.dipole-field');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const SP = 34;          // grid spacing (px)
    const HALF = 10;        // half-length of an arrow
    const SIGMA = 95;       // reach of the cursor's field
    const SWITCH = 0.6;     // field strength above which a dipole switches for good
    const AXIS = Math.PI / 2;

    let W = 0, H = 0, cells = [];
    const field = { x: 0, y: 0, on: false, pulseUntil: 0 };

    const build = () => {
      [W, H] = fitCanvas(canvas, ctx);
      // Domains: Voronoi regions, each polarized along one of four axes
      const n = Math.max(6, Math.round(W * H / 52000));
      const seeds = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), a: Math.floor(rand(0, 4)) * AXIS }));
      const cols = Math.ceil(W / SP), rows = Math.ceil(H / SP);
      const ox = (W - (cols - 1) * SP) / 2, oy = (H - (rows - 1) * SP) / 2;
      cells = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * SP, y = oy + r * SP;
          let best = seeds[0], bd = Infinity;
          for (const sd of seeds) {
            const d = (sd.x - x) ** 2 + (sd.y - y) ** 2;
            if (d < bd) { bd = d; best = sd; }
          }
          const a = best.a + rand(-0.12, 0.12);
          cells.push({ x, y, dom: a, ang: a, glow: 0 });
        }
      }
    };

    const arrow = c => {
      const cs = Math.cos(c.ang), sn = Math.sin(c.ang);
      const x2 = c.x + cs * HALF, y2 = c.y + sn * HALF;
      ctx.moveTo(c.x - cs * HALF, c.y - sn * HALF);
      ctx.lineTo(x2, y2);
      ctx.moveTo(x2 + Math.cos(c.ang + 2.6) * 4.5, y2 + Math.sin(c.ang + 2.6) * 4.5);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x2 + Math.cos(c.ang - 2.6) * 4.5, y2 + Math.sin(c.ang - 2.6) * 4.5);
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = rgba(C.inkSoft, 0.12);
      ctx.beginPath();
      for (const c of cells) if (c.glow < 0.04) arrow(c);
      ctx.stroke();
      for (const c of cells) {
        if (c.glow < 0.04) continue;
        ctx.strokeStyle = rgba(mix(C.inkSoft, C.accent, clamp01(c.glow * 1.5)), 0.15 + 0.6 * c.glow);
        ctx.lineWidth = 1.3 + 0.5 * c.glow;
        ctx.beginPath();
        arrow(c);
        ctx.stroke();
      }
    };

    const step = (dt, now) => {
      const on = field.on || now < field.pulseUntil;
      const kAng = reduceMotion ? 1 : 1 - Math.exp(-dt / 0.12);
      let busy = on;
      for (const c of cells) {
        let w = 0, phi = 0;
        if (on) {
          const dx = c.x - field.x, dy = c.y - field.y, d2 = dx * dx + dy * dy;
          if (d2 < 9 * SIGMA * SIGMA) { w = Math.exp(-d2 / (2 * SIGMA * SIGMA)); phi = Math.atan2(dy, dx); }
        }
        if (w > SWITCH) c.dom = Math.round(phi / AXIS) * AXIS;       // switched: remembers the new axis
        const tx = (1 - w) * Math.cos(c.dom) + w * Math.cos(phi);
        const ty = (1 - w) * Math.sin(c.dom) + w * Math.sin(phi);
        const diff = Math.atan2(Math.sin(Math.atan2(ty, tx) - c.ang), Math.cos(Math.atan2(ty, tx) - c.ang));
        c.ang += diff * kAng;
        const kGlow = reduceMotion ? 1 : 1 - Math.exp(-dt / (w > c.glow ? 0.08 : 0.7));
        c.glow += (w - c.glow) * kGlow;
        if (Math.abs(diff) > 0.003 || c.glow > 0.005) busy = true;
      }
      draw();
      return busy;
    };

    build();
    draw();
    const kick = animator(section, step);

    const at = e => {
      const r = section.getBoundingClientRect();
      field.x = e.clientX - r.left;
      field.y = e.clientY - r.top;
    };
    section.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      at(e); field.on = true; kick();
    }, { passive: true });
    section.addEventListener('pointerleave', () => { field.on = false; kick(); });
    section.addEventListener('click', e => {        // a tap (or click) gives a short field pulse
      at(e); field.pulseUntil = performance.now() + 600; kick();
    });

    let lastW = W, lastH = H;
    new ResizeObserver(() => {
      if (section.clientWidth === lastW && Math.abs(section.clientHeight - lastH) < 2) return;
      lastW = section.clientWidth; lastH = section.clientHeight;
      build(); draw();
    }).observe(section);
  })();

  /* ------------------------------------------------------------------------
     4. Research-card figures (animate on hover; on touch screens, while visible)
     ------------------------------------------------------------------------ */
  const PAINTERS = {
    // High-power piezoelectrics: drive harder → larger amplitude, harmonic
    // distortion and a lower resonance frequency (softening)
    power: {
      init: s => { s.level = 0; s.t = 0; },
      update(s, dt) {
        s.level += (s.target - s.level) * (1 - Math.exp(-dt / 0.7));
        s.t += dt;
        return s.target > 0 || s.level > 0.003;
      },
      draw(ctx, s, W, H) {
        const L = s.level, mid = H / 2, pad = 14, span = W - 2 * pad;
        ctx.strokeStyle = rgba(C.inkSoft, 0.14);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad, mid); ctx.lineTo(W - pad, mid); ctx.stroke();

        const soft = 1 - 0.16 * L * L;
        const amp = H * (0.14 + 0.24 * L);
        const norm = 1 + 0.48 * L * L;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const u = i / 140;
          const th = 2 * Math.PI * (3 * soft * u - 1.1 * soft * s.t);
          const y = (Math.sin(th) + 0.32 * L * L * Math.sin(2 * th + 0.8) + 0.16 * L ** 3 * Math.sin(3 * th)) / norm;
          const px = pad + u * span, py = mid - amp * y;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.strokeStyle = rgba(mix(C.inkSoft, C.accent, L), 0.85);
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.stroke();

        if (L > 0.02) {
          ctx.fillStyle = rgba(C.accent, L);
          ctx.font = '500 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'right';
          ctx.fillText('Q↓  f↓', W - 10, 14);
        }
      },
    },

    // THz nonlinear phononics: a single-cycle pulse arrives, drives the polar
    // mode in its double well until it hops the barrier — polarization switched
    thz: {
      init: s => { s.side = -1; s.run = -1; s.idle = 0; s.first = false; },
      pos(s) {
        const r = s.run, sg = s.side;
        if (r < 0.7) return sg;
        if (r < 1.6) return sg * (1 - 0.8 * (r - 0.7) / 0.9 * Math.sin(2 * Math.PI * 2.5 * (r - 0.7)));
        const q = r - 1.6;
        return -sg * (1 - 1.2 * Math.exp(-q / 0.22) * Math.cos(2 * Math.PI * 2.5 * q));
      },
      update(s, dt) {
        if (s.run >= 0) {
          s.run += dt;
          if (s.run >= 2.8) { s.run = -1; s.side = -s.side; s.idle = 0; }
        } else {
          s.idle += dt;
          if (s.target && (s.first || s.idle > 1.0)) { s.run = 0; s.first = false; }
        }
        return s.run >= 0 || s.target > 0;
      },
      start: s => { s.first = s.run < 0; },
      draw(ctx, s, W, H) {
        const X = x => W * 0.5 + x * W * 0.25;
        const V = x => (x * x - 1) ** 2;
        const base = H * 0.86, vs = H * 0.5;
        const Y = x => base - V(x) * vs;

        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const x = -1.9 + 3.8 * i / 120;
          i ? ctx.lineTo(X(x), Y(x)) : ctx.moveTo(X(x), Y(x));
        }
        ctx.strokeStyle = rgba(C.inkSoft, 0.5);
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const x = s.run >= 0 ? this.pos(s) : s.side;
        const bx = X(x), by = Y(x) - 5.5;

        // polarization arrow above the ion
        const len = 8 * Math.min(1, Math.abs(x)) * Math.sign(x);
        ctx.strokeStyle = rgba(C.accent, 0.9);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx - len, by - 13); ctx.lineTo(bx + len, by - 13);
        if (Math.abs(len) > 2) {
          const d = Math.sign(len);
          ctx.moveTo(bx + len - d * 4, by - 16); ctx.lineTo(bx + len, by - 13); ctx.lineTo(bx + len - d * 4, by - 10);
        }
        ctx.stroke();

        ctx.fillStyle = rgba(C.accent, 1);
        ctx.beginPath(); ctx.arc(bx, by, 5, 0, 2 * Math.PI); ctx.fill();

        // the THz pulse (single-cycle waveform) on its way in
        if (s.run >= 0 && s.run < 1.05) {
          const target = X(s.side);
          const cx = -30 + (target + 30) * s.run / 0.7;
          const alpha = s.run < 0.7 ? 1 : Math.max(0, 1 - (s.run - 0.7) / 0.35);
          const py = H * 0.24, wpx = 9;
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const xi = -3 + 6 * i / 40;
            const g = -xi * Math.exp(-xi * xi) * 2.33;
            const px = cx + xi * wpx, yy = py - g * H * 0.15;
            i ? ctx.lineTo(px, yy) : ctx.moveTo(px, yy);
          }
          ctx.strokeStyle = rgba(C.nightSoft, 0.85 * alpha);
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = rgba(C.nightSoft, 0.7 * alpha);
          ctx.font = '500 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('THz', cx, py - H * 0.17);
        }
      },
    },

    // Light–ferroelectric coupling: photon upconversion — two infrared photons
    // climb the ladder of levels, one visible (green) photon comes out
    lum: {
      init: s => { s.ph = 0; s.parts = []; },
      update(s, dt, W, H) {
        if (s.target || s.ph > 0) {
          const before = s.ph;
          s.ph += dt;
          if (before < 0.85 && s.ph >= 0.85) {
            for (let i = 0; i < 7; i++) {
              const a = rand(0, 2 * Math.PI), v = rand(14, 30);
              s.parts.push({ x: W * 0.73, y: H * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, life: 1 });
            }
          }
          if (s.ph >= 1.9) s.ph = s.target ? s.ph - 1.9 : 0;
        }
        for (const p of s.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt / 1.1; }
        s.parts = s.parts.filter(p => p.life > 0);
        return s.target > 0 || s.ph > 0 || s.parts.length > 0;
      },
      draw(ctx, s, W, H) {
        const x0 = W * 0.08, x1 = W * 0.46;
        const G = H * 0.82, I = H * 0.5, E = H * 0.2;
        ctx.strokeStyle = rgba(C.inkSoft, 0.45);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (const y of [G, I, E]) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
        ctx.stroke();

        const idle = s.ph === 0;
        const fade = s.ph > 1.25 ? Math.max(0, 1 - (s.ph - 1.25) / 0.45) : 1;
        const vArrow = (x, ya, yb, p, color, dashed, alpha) => {
          if (p <= 0 || alpha <= 0) return;
          const yEnd = ya + (yb - ya) * p, d = Math.sign(yb - ya);
          ctx.strokeStyle = rgba(color, alpha);
          ctx.lineWidth = dashed ? 1.6 : 2;
          ctx.setLineDash(dashed ? [3, 3] : []);
          ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(x, yEnd); ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(x - 3.5, yEnd - d * 4.5); ctx.lineTo(x, yEnd); ctx.lineTo(x + 3.5, yEnd - d * 4.5);
          ctx.stroke();
        };
        if (idle) {
          vArrow(W * 0.17, G - 2, I + 2, 1, C.accentDeep, true, 0.3);
          vArrow(W * 0.25, I - 2, E + 2, 1, C.accentDeep, true, 0.3);
          vArrow(W * 0.37, E + 2, G - 2, 1, C.green, false, 0.35);
        } else {
          vArrow(W * 0.17, G - 2, I + 2, clamp01(s.ph / 0.3), C.accentDeep, true, 0.9 * fade);
          vArrow(W * 0.25, I - 2, E + 2, clamp01((s.ph - 0.35) / 0.3), C.accentDeep, true, 0.9 * fade);
          vArrow(W * 0.37, E + 2, G - 2, clamp01((s.ph - 0.7) / 0.25), C.green, false, 0.95 * fade);
        }

        // emission glow
        const b = idle ? 0 : Math.exp(-(((s.ph - 1.0) / 0.28) ** 2));
        const gx = W * 0.73, gy = H * 0.5, R = 12 + 20 * b;
        const grd = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
        grd.addColorStop(0, rgba(C.green, 0.25 + 0.45 * b));
        grd.addColorStop(1, rgba(C.green, 0));
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(gx, gy, R, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = rgba(C.green, 0.55 + 0.4 * b);
        ctx.beginPath(); ctx.arc(gx, gy, 2.6, 0, 2 * Math.PI); ctx.fill();

        // sparkles
        ctx.strokeStyle = rgba(C.green, 1);
        for (const p of s.parts) {
          const r = 2.6 * p.life + 0.8;
          ctx.globalAlpha = p.life;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x + r, p.y);
          ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x, p.y + r);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      },
    },
  };

  document.querySelectorAll('.research-viz').forEach(canvas => {
    const painter = PAINTERS[canvas.dataset.viz];
    if (!painter) return;
    const ctx = canvas.getContext('2d');
    const card = canvas.closest('.research-card') || canvas;
    const s = { target: 0 };
    painter.init(s);
    let W = 0, H = 0;
    const render = () => { ctx.clearRect(0, 0, W, H); painter.draw(ctx, s, W, H); };

    new ResizeObserver(() => { [W, H] = fitCanvas(canvas, ctx); render(); }).observe(canvas);
    if (reduceMotion) return;             // static figures only

    const kick = animator(canvas, dt => {
      const again = painter.update(s, dt, W, H);
      render();
      return again;
    });
    const on = () => { s.target = 1; if (painter.start) painter.start(s); kick(); };
    const off = () => { s.target = 0; kick(); };

    if (canHover) {
      card.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') on(); });
      card.addEventListener('pointerleave', off);
    } else {
      // touch screens: play while the card is on screen
      new IntersectionObserver(([entry]) => (entry.isIntersecting ? on() : off()), { threshold: 0.6 }).observe(card);
    }
  });

  /* ------------------------------------------------------------------------
     5. For visitors who open the console
     ------------------------------------------------------------------------ */
  window.whale = {
    sing() { whales.forEach(w => w.sing()); return '♪ ~ ~ ~'; },
  };
  console.log('%c🐋', 'font-size: 44px; line-height: 1.2');
  console.log(
    '%cHello, curious visitor — you found the whale.%c\n' +
    'If ferroelectrics, high-power piezoelectrics or terahertz phononics are your thing,\n' +
    'I would be glad to hear from you: jing.lyu@nus.edu.sg\n%cTry: whale.sing()',
    'font: 600 13px Inter, sans-serif; color: #c14f1e',
    'font: 12px Inter, sans-serif; color: #4a4640',
    'font: 12px monospace; color: #7c7670'
  );
})();
