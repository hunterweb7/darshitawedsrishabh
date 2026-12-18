/* ===================================================================================
   CINE: living scenes, parallax and light on text (see cine.css).
   Runs only with motion allowed (html.mo). One requestAnimationFrame loop drives every
   particle canvas and the parallax; it sleeps when nothing is on screen or the tab is hidden.
   =================================================================================== */
(() => {
  'use strict';
  const root = document.documentElement;
  // needs motion allowed and the observers; anything older keeps the still page
  if (!root.classList.contains('mo') || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const MR = root.lang === 'mr';
  const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const low = () => root.classList.contains('lowfx');
  const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  // which optional Flow pieces exist in assets/flow (set when they are exported)
  const HAS = { garland: true, palaceFar: false };
  // the couple's names as the page prints them (read before any splitting)
  const NAMES = ['.n1', '.with', '.n2'].map((s) => { const e = document.querySelector('#hero h1 ' + s); return e ? e.textContent.trim() : ''; }).concat([(document.querySelector('#hero .hero-sub') || {}).textContent || '']);

  /* ---------- picture helper (avif + webp, every URL starts with 'assets/ so the build rewrites it) ---------- */
  const pic = (name, ws, sizes, cls, w, h) => {
    const set = (ext) => ws.map((x) => 'assets/flow/' + name + '-' + x + '.' + ext + ' ' + x + 'w').join(', ');
    const last = ws[ws.length - 1];
    return '<picture><source type="image/avif" srcset="' + set('avif') + '" sizes="' + sizes + '"><img class="' + cls + '" src="' + 'assets/flow/' + name + '-' + last + '.webp" srcset="' + set('webp') + '" sizes="' + sizes + '" width="' + w + '" height="' + h + '" alt="" loading="lazy" decoding="async"></picture>';
  };

  /* =================== SPRITES =================== */
  const SPR = new Map();
  function sprite(kind, color) {
    const key = kind + color; if (SPR.has(key)) return SPR.get(key);
    const c = document.createElement('canvas'), x = c.getContext('2d');
    if (kind === 'petal') {
      c.width = 34; c.height = 22; const g = x.createRadialGradient(12, 9, 1, 15, 11, 16);
      g.addColorStop(0, '#fff'); g.addColorStop(.25, color); g.addColorStop(1, shade(color, -.28));
      x.fillStyle = g; x.beginPath(); x.moveTo(2, 11); x.bezierCurveTo(6, 1, 24, 0, 32, 9); x.bezierCurveTo(26, 21, 8, 22, 2, 11); x.fill();
      x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = .8; x.beginPath(); x.moveTo(4, 11); x.quadraticCurveTo(16, 9, 30, 9); x.stroke();
    } else if (kind === 'leaf') {
      c.width = 36; c.height = 16; x.fillStyle = color; x.beginPath(); x.moveTo(1, 8); x.quadraticCurveTo(14, -3, 35, 8); x.quadraticCurveTo(14, 19, 1, 8); x.fill();
      x.strokeStyle = shade(color, -.3); x.lineWidth = 1; x.beginPath(); x.moveTo(2, 8); x.lineTo(33, 8); x.stroke();
    } else if (kind === 'dot') {
      c.width = c.height = 32; const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, '#fff'); g.addColorStop(.18, color); g.addColorStop(.5, hexA(color, .35)); g.addColorStop(1, hexA(color, 0));
      x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    } else if (kind === 'orb') {
      c.width = c.height = 64; const g = x.createRadialGradient(26, 24, 2, 32, 32, 31);
      g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.35, hexA(color, .22)); g.addColorStop(.86, hexA(color, .16)); g.addColorStop(1, hexA(color, 0));
      x.fillStyle = g; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
      x.strokeStyle = hexA(color, .45); x.lineWidth = 1.2; x.beginPath(); x.arc(32, 32, 27, 0, 7); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(23, 21, 6, 3, -.7, 0, 7); x.fill();
    } else if (kind === 'star') {
      c.width = c.height = 24; const g = x.createRadialGradient(12, 12, 0, 12, 12, 12);
      g.addColorStop(0, '#fff'); g.addColorStop(.2, hexA(color, .9)); g.addColorStop(1, hexA(color, 0)); x.fillStyle = g; x.fillRect(0, 0, 24, 24);
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = .7; x.beginPath(); x.moveTo(12, 2); x.lineTo(12, 22); x.moveTo(2, 12); x.lineTo(22, 12); x.stroke();
    }
    SPR.set(key, c); return c;
  }
  function hexA(h, a) { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function shade(h, k) { const n = parseInt(h.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v + (k < 0 ? v * k : (255 - v) * k)))); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(f).map((v) => v.toString(16).padStart(2, '0')).join(''); }

  /* =================== PARTICLE FIELDS =================== */
  // a type: k sprite kind, c colours, m mode (fall|rise|wander|twinkle|float), n count per 100 000 px², s size range (px), v speed range (px/s)
  const P = {
    blossom: { k: 'petal', c: ['#F6C9D2', '#F3B4C2', '#FBE1E6', '#F7D6C4'], m: 'fall', n: 2.4, s: [7, 13], v: [18, 42] },
    rose: { k: 'petal', c: ['#D9466E', '#E8718F', '#C23358', '#F29BB0'], m: 'fall', n: 2.6, s: [8, 14], v: [24, 50] },
    marigold: { k: 'petal', c: ['#F2A93B', '#F7C04A', '#E8892B', '#FAD46E'], m: 'fall', n: 2.6, s: [6, 11], v: [26, 52] },
    leaves: { k: 'leaf', c: ['#7FA36A', '#9BB87F', '#6E8F5C', '#B5C98F'], m: 'fall', n: 1.4, s: [9, 15], v: [16, 34] },
    confetti: { k: 'petal', c: ['#E0408A', '#F2B233', '#2FA7A0', '#C77DD8', '#F6A0B8'], m: 'fall', n: 1.6, s: [6, 10], v: [30, 60] },
    motes: { k: 'dot', c: ['#FFE6A6', '#FFD98A', '#FFF2CC'], m: 'float', n: 2.2, s: [3, 7], v: [6, 16] },
    dust: { k: 'dot', c: ['#E6C985', '#F2DDA4'], m: 'float', n: 1.6, s: [2, 5], v: [5, 12] },
    embers: { k: 'dot', c: ['#FFC66B', '#FFAE4A', '#FFE2A0'], m: 'rise', n: 1.8, s: [3, 7], v: [14, 30] },
    fireflies: { k: 'dot', c: ['#E9F59A', '#FFE9A0', '#D6F07A'], m: 'wander', n: 1.5, s: [5, 10], v: [12, 26] },
    gold: { k: 'dot', c: ['#FFD98A', '#F4C46A'], m: 'float', n: 1.8, s: [2, 5], v: [6, 14] },
    stars: { k: 'star', c: ['#FFFFFF', '#FFF3D6', '#DDE6FF'], m: 'twinkle', n: 5.5, s: [5, 11], v: [0, 0], top: .62 },
    orbs: { k: 'orb', c: ['#F06AA8', '#2FC2B8', '#F5B93E', '#B98BE8', '#FF8FA3'], m: 'float', n: .9, s: [16, 38], v: [8, 18] }
  };
  const fields = [];
  class Field {
    constructor(host, types, back) {
      this.host = host; this.types = types; this.ps = []; this.burst = []; this.on = false; this.px = -9999; this.py = -9999;
      const cv = this.cv = document.createElement('canvas'); cv.className = 'cx-fx' + (back ? ' back' : ''); cv.setAttribute('aria-hidden', 'true');
      host.prepend(cv); this.ctx = cv.getContext('2d'); this.size(); fields.push(this);
    }
    size() {
      const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
      this.W = w; this.H = h; this.cv.width = Math.round(w * DPR); this.cv.height = Math.round(h * DPR);
      const area = w * Math.min(h, 1400) / 1e5, cap = innerWidth < 700 ? 60 : 110, f = low() ? .45 : 1;
      this.ps = [];
      this.types.forEach((t) => { const T = P[t]; const n = Math.min(cap, Math.round(T.n * area * f)); for (let i = 0; i < n; i++) this.ps.push(this.make(T, true)); });
    }
    make(T, scatter) {
      const s = rnd(T.s[0], T.s[1]), p = { T, s, c: pick(T.c), x: rnd(0, this.W), y: scatter ? rnd(0, this.H) : -20, v: rnd(T.v[0], T.v[1]), ph: rnd(0, 6.28), w: rnd(.6, 1.6), r: rnd(0, 6.28), vr: rnd(-1.6, 1.6), a: rnd(.55, 1), vx: 0, vy: 0 };
      if (T.m === 'rise' || T.m === 'float') p.y = scatter ? rnd(0, this.H) : this.H + 20;
      if (T.m === 'twinkle') { p.y = rnd(0, this.H * (T.top || 1)); p.a = rnd(.3, 1); }
      if (T.m === 'wander') { p.vx = rnd(-1, 1) * p.v; p.vy = rnd(-1, 1) * p.v; p.y = rnd(this.H * .25, this.H); }
      p.img = sprite(T.k, p.c); return p;
    }
    spawnBurst(x, y, n) {
      const t = P[this.types.find((k) => P[k].m === 'fall') || 'blossom'];
      for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(60, 220), s = rnd(t.s[0], t.s[1] * 1.15); this.burst.push({ T: t, s, img: sprite(t.k, pick(t.c)), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, r: rnd(0, 6.28), vr: rnd(-5, 5), ph: rnd(0, 6.28), life: rnd(2.2, 3.6), a: 1 }); }
    }
    step(dt, t) {
      const c = this.ctx, W = this.W, H = this.H; if (!W) return;
      c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
      const px = this.px, py = this.py;
      for (const p of this.ps) {
        const m = p.T.m;
        if (m === 'fall') { p.y += p.v * dt; p.x += Math.sin(t * p.w + p.ph) * 22 * dt + 8 * dt; p.r += p.vr * dt; if (p.y > H + 20 || p.x > W + 30) { Object.assign(p, this.make(p.T, false)); p.x = rnd(-20, W); } }
        else if (m === 'rise') { p.y -= p.v * dt; p.x += Math.sin(t * p.w + p.ph) * 10 * dt; if (p.y < -20) Object.assign(p, this.make(p.T, false)); }
        else if (m === 'float') { p.y -= p.v * dt; p.x += Math.sin(t * .4 * p.w + p.ph) * 14 * dt; if (p.y < -40) Object.assign(p, this.make(p.T, false)); }
        else if (m === 'wander') { p.vx += rnd(-1, 1) * 40 * dt; p.vy += rnd(-1, 1) * 40 * dt; const sp = Math.hypot(p.vx, p.vy), mx = p.v; if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < H * .15 || p.y > H) p.vy *= -1; }
        if (px > -999 && m !== 'twinkle') { const dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy; if (d2 < 9000) { const d = Math.sqrt(d2) || 1, f = (95 - d) * 3.2 * dt; p.x += dx / d * f; p.y += dy / d * f; p.r += f * .05; } }
        this.draw(p, t);
      }
      for (let i = this.burst.length - 1; i >= 0; i--) { const p = this.burst[i]; p.life -= dt; p.vy += 120 * dt; p.vx *= (1 - 1.4 * dt); p.x += (p.vx + Math.sin(t * 2 + p.ph) * 30) * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.a = Math.min(1, p.life); if (p.life <= 0) { this.burst.splice(i, 1); continue; } this.draw(p, t); }
    }
    draw(p, t) {
      const c = this.ctx, m = p.T.m, k = p.T.k; let a = p.a, s = p.s;
      if (m === 'twinkle') a = p.a * (.45 + .55 * Math.abs(Math.sin(t * p.w * 1.3 + p.ph)));
      else if (m === 'wander') a = .25 + .75 * Math.abs(Math.sin(t * p.w * 1.6 + p.ph));
      else if (m === 'float' || m === 'rise') a = p.a * (.5 + .5 * Math.sin(t * p.w + p.ph));
      c.globalAlpha = a;
      if (k === 'petal' || k === 'leaf') {
        const fl = Math.cos(t * p.w * 2.2 + p.ph); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.translate(p.x, p.y); c.rotate(p.r); c.scale(1, .35 + .65 * Math.abs(fl));
        const w = s * 1.55, h = s; c.drawImage(p.img, -w / 2, -h / 2, w, h);
      } else { c.setTransform(DPR, 0, 0, DPR, 0, 0); const w = k === 'dot' ? s * 3.2 : s * 2; c.drawImage(p.img, p.x - w / 2, p.y - w / 2, w, w); }
      c.globalAlpha = 1;
    }
  }

  /* =================== DOM AMBIENT: sun, rays, clouds, birds, hummingbird, butterflies, shooting stars, moon, garlands =================== */
  const birdSvg = '<svg viewBox="0 0 40 20" aria-hidden="true"><path class="wl" d="M20 14 C15 6 8 4 1 6 C8 8 13 11 20 15Z" fill="currentColor"/><path class="wr" d="M20 14 C25 6 32 4 39 6 C32 8 27 11 20 15Z" fill="currentColor"/><ellipse cx="20" cy="14.5" rx="2.4" ry="1.6" fill="currentColor"/></svg>';
  function amb(host, front) { const d = document.createElement('div'); d.className = 'cx-amb' + (front ? ' front' : ''); d.setAttribute('aria-hidden', 'true'); host.prepend(d); return d; }
  function sun(a, x, y) { a.insertAdjacentHTML('beforeend', '<div class="cx-sun" style="--rx:' + x + ';--ry:' + y + '"></div><div class="cx-rays" style="--rx:' + x + ';--ry:' + y + '"></div>'); }
  function clouds(a, n, top, tint) {
    for (let i = 0; i < n; i++) { const d = document.createElement('div'); d.className = 'cx-cloud'; const dur = rnd(110, 190); d.style.cssText = '--cy:' + rnd(top[0], top[1]).toFixed(1) + '%;--cw:' + rnd(30, 52).toFixed(0) + 'vw;--cd:' + dur.toFixed(0) + 's;--cdl:-' + rnd(0, dur).toFixed(0) + 's;--co:' + rnd(.45, .85).toFixed(2) + (tint ? ';filter:blur(2px) sepia(.25)' : ''); a.append(d); }
  }
  function flock(a, opt) {
    const W = a.clientWidth, H = a.clientHeight; if (!W) return;
    const n = (Math.random() * (opt.max - 2) + 2) | 0, f = document.createElement('div'), ltr = Math.random() < .6, y0 = rnd(opt.y[0], opt.y[1]) * H, bw = rnd(opt.bw[0], opt.bw[1]);
    f.style.cssText = 'position:absolute;left:0;top:0';
    for (let i = 0; i < n; i++) { const b = document.createElement('div'); b.className = 'cx-bird'; const k = i === 0 ? 1 : rnd(.75, 1); b.style.cssText = '--bw:' + (bw * k).toFixed(1) + 'px;--fl:' + rnd(380, 620).toFixed(0) + 'ms;--bo:' + opt.o + ';--bc:' + opt.c + ';left:' + (-(i % 2 ? 1 : -1) * Math.ceil(i / 2) * bw * .9 * (ltr ? -1 : 1) - Math.ceil(i / 2) * bw * 1.2 * (ltr ? 1 : -1)).toFixed(0) + 'px;top:' + (Math.ceil(i / 2) * bw * .55 * (i % 2 ? 1 : 1.2)).toFixed(0) + 'px'; b.innerHTML = birdSvg; f.append(b); }
    a.append(f);
    const x0 = ltr ? -120 : W + 120, x1 = ltr ? W + 160 : -160, dy = rnd(-.12, .06) * H, dur = rnd(opt.dur[0], opt.dur[1]) * 1000;
    const kf = []; for (let i = 0; i <= 6; i++) { const q = i / 6; kf.push({ transform: 'translate(' + (x0 + (x1 - x0) * q).toFixed(0) + 'px,' + (y0 + dy * q + Math.sin(q * 6.28) * 14).toFixed(0) + 'px) scale(' + (ltr ? 1 : -1) + ',1)' }); }
    f.animate(kf, { duration: dur, easing: 'linear' }).finished.then(() => f.remove(), () => f.remove());
  }
  function hummingbird(a, pts) {
    const W = a.clientWidth, H = a.clientHeight; if (!W) return;
    const d = document.createElement('div'); d.className = 'cx-hb'; d.style.setProperty('--hw', (innerWidth < 700 ? 54 : 74) + 'px');
    d.innerHTML = '<img src="' + 'assets/flow/hbird-160.webp" srcset="' + 'assets/flow/hbird-160.webp 160w, ' + 'assets/flow/hbird-320.webp 320w" sizes="74px" width="160" height="196" alt="" data-bleed>'; a.append(d);
    const fromR = Math.random() < .5, sx = fromR ? 1 : -1, P0 = [fromR ? W + 90 : -90, H * rnd(.15, .4)], p1 = pick(pts), p2 = pick(pts);
    const at = (x, y, s) => ({ transform: 'translate(' + (x * W).toFixed(0) + 'px,' + (y * H).toFixed(0) + 'px) scale(' + s + ',1)' });
    const k = [{ transform: 'translate(' + P0[0] + 'px,' + P0[1].toFixed(0) + 'px) scale(' + -sx + ',1)', offset: 0 },
      Object.assign(at(p1[0], p1[1], -sx), { offset: .22 }), Object.assign(at(p1[0] + .01, p1[1] - .015, -sx), { offset: .45 }),
      Object.assign(at(p2[0], p2[1], sx), { offset: .62 }), Object.assign(at(p2[0] - .01, p2[1] + .01, sx), { offset: .82 }),
      { transform: 'translate(' + (fromR ? -100 : W + 100) + 'px,' + (H * rnd(.05, .3)).toFixed(0) + 'px) scale(' + sx + ',1)', offset: 1 }];
    d.animate(k, { duration: rnd(9, 12) * 1000, easing: 'ease-in-out' }).finished.then(() => d.remove(), () => d.remove());
  }
  function butterfly(a, name, area) {
    const W = a.clientWidth, H = a.clientHeight; if (!W) return;
    const d = document.createElement('div'); d.className = 'cx-bf'; d.style.setProperty('--fw', rnd(24, 36).toFixed(0) + 'px');
    d.innerHTML = '<img src="' + 'assets/flow/' + name + '-72.webp" width="72" height="' + (name === 'butterfly-a' ? 49 : 50) + '" alt="">'; a.append(d);
    const k = []; let x = rnd(area[0], area[1]), y = rnd(area[2], area[3]);
    for (let i = 0; i < 9; i++) { x = Math.max(0, Math.min(1, x + rnd(-.18, .18))); y = Math.max(area[2], Math.min(area[3], y + rnd(-.12, .12))); k.push({ transform: 'translate(' + (x * W).toFixed(0) + 'px,' + (y * H).toFixed(0) + 'px) rotate(' + rnd(-25, 25).toFixed(0) + 'deg)' }); }
    k.push({ transform: 'translate(' + (x < .5 ? -60 : W + 60) + 'px,' + (y * H - 80).toFixed(0) + 'px)' });
    d.animate(k, { duration: rnd(14, 20) * 1000, easing: 'ease-in-out' }).finished.then(() => d.remove(), () => d.remove());
  }
  function shoot(a, maxY) {
    const W = a.clientWidth, H = a.clientHeight; if (!W) return;
    const s = document.createElement('i'); s.className = 'cx-shoot'; const ang = rnd(18, 36), x = rnd(.25, 1) * W, y = rnd(.02, maxY) * H, len = rnd(180, 340);
    s.style.left = x + 'px'; s.style.top = y + 'px'; a.append(s);
    const dx = -Math.cos(ang * Math.PI / 180) * len, dy = Math.sin(ang * Math.PI / 180) * len;
    s.animate([{ transform: 'translate(0,0) rotate(' + (180 - ang) + 'deg) scaleX(.2)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (180 - ang) + 'deg) scaleX(1)', opacity: 0 }], { duration: rnd(800, 1200), easing: 'cubic-bezier(.3,.1,.6,1)' }).finished.then(() => s.remove(), () => s.remove());
  }
  function garlands(host, n, gw) {
    if (!HAS.garland) return;
    const g = document.createElement('div'); g.className = 'cx-gar'; g.setAttribute('aria-hidden', 'true'); g.style.setProperty('--gw', gw);
    let h = ''; for (let i = 0; i < n; i++) h += pic('garland', [108, 240], '32px', '', 240, 2575); g.innerHTML = h; host.prepend(g); return g;
  }

  /* =================== SCENES =================== */
  const scenes = [];   // {host, field, back, timers:[fn, min, max], on}
  function scene(host, cfg) {
    if (!host) return null;
    const s = { host, cfg, on: false, timers: [] };
    if (cfg.amb) { s.amb = amb(host, false); cfg.amb(s.amb, s); }
    if (cfg.back) s.back = new Field(host, cfg.back, true);
    if (cfg.fx) s.field = new Field(host, cfg.fx, false);
    if (s.field) { s.field.on = false; }
    scenes.push(s); return s;
  }
  const every = (s, fn, a, b) => s.timers.push({ fn, a, b, next: 0 });

  // a vista band after the Letter: the palace of the video in its garden, with a peacock and a hummingbird
  const invite = $('#invite');
  if (false) {
    invite.insertAdjacentHTML('afterend', '<div class="cx-vista" aria-hidden="true"><div class="hills"></div>' +
      pic('palace-sk', [800, 1600], 'min(118vw,1100px)', 'pal', 1600, 1027) + pic('chhatri', [300, 600], '150px', 'chh', 600, 991) +
      pic('peacock', [300, 600], '200px', 'pk', 600, 1087) + pic('cluster-a', [300, 640], '380px', 'cl a', 640, 634) + pic('cluster-b', [300, 640], '300px', 'cl b', 640, 632) + '</div>');
  }
  const vista = $('.cx-vista');

  // HERO: morning-gold courtyard
  const hero = $('#hero'), stage = hero && $('.stage', hero);
  if (stage && HAS.palaceFar) { const sk = $('.skyline', stage); if (sk) sk.insertAdjacentHTML('beforebegin', pic('palace-far', [800, 1600], '(min-width:1024px) 70vw, 108vw', 'cx-palace', 1600, 477)); }
  const H = scene(stage, { fx: ['blossom', 'motes'], amb(a, s) { sun(a, '84%', '6%'); clouds(a, 3, [4, 26]); every(s, () => flock(a, { y: [.08, .3], bw: [14, 22], max: 6, dur: [16, 24], o: .55, c: '#4A3A30' }), 4, 10); } });
  if (H) { H.ioHost = hero; every(H, () => hummingbird(H.amb, [[.62, .5], [.2, .42], [.75, .3]]), 7, 16); }
  scene($('#invite'), { fx: ['dust'] });
  const V = scene(vista, { fx: ['blossom', 'motes'], amb(a, s) { sun(a, '50%', '8%'); clouds(a, 3, [2, 18]); every(s, () => flock(a, { y: [.05, .22], bw: [10, 18], max: 7, dur: [14, 22], o: .5, c: '#4A3A30' }), 3, 8); every(s, () => hummingbird(a, [[.7, .55], [.18, .6], [.5, .35]]), 2, 12); every(s, () => butterfly(a, 'butterfly-a', [.1, .9, .5, .9]), 2, 9); } });
  scene($('#countdown'), { fx: ['embers'] });
  // MATA PUJAN: a dusk-pink terrace, marigold petals, garlands
  const mata = $('#ev-mata');   // the toran now hangs across the top in place of loose garlands
  scene(mata, { fx: ['marigold', 'motes'], amb(a, s) { sun(a, '86%', '12%'); clouds(a, 2, [6, 20]); every(s, () => flock(a, { y: [.06, .2], bw: [12, 18], max: 5, dur: [15, 22], o: .5, c: '#5A3A40' }), 5, 12); } });
  // MEHNDI: leaves and butterflies among the jaali
  scene($('#ev-mehndi'), { fx: ['leaves', 'motes'], amb(a, s) { clouds(a, 2, [4, 16]); every(s, () => butterfly(a, pick(['butterfly-a', 'butterfly-b']), [.05, .95, .2, .85]), 1, 6); } });
  // SANGEET: the one night: stars, a moon, shooting stars, fireflies and floating gold
  scene($('#ev-sangeet'), { back: ['stars'], fx: ['fireflies', 'gold'], amb(a, s) { a.insertAdjacentHTML('beforeend', '<div class="cx-moon"></div>'); every(s, () => shoot(a, .35), 2, 6); } });
  // CARNIVAL: morning light, floating coloured lights, birds
  scene($('#ev-carnival'), { fx: ['orbs', 'confetti'], amb(a, s) { sun(a, '12%', '16%'); clouds(a, 3, [8, 30]); every(s, () => flock(a, { y: [.1, .35], bw: [14, 22], max: 6, dur: [14, 20], o: .55, c: '#3B3340' }), 4, 10); } });
  // WEDDING: the Godhuli hour: rose petals, low warm sun, homing birds, garlands
  const wed = $('#ev-wedding');
  scene(wed, { fx: ['rose', 'motes', 'fireflies'], amb(a, s) { every(s, () => flock(a, { y: [.05, .25], bw: [12, 20], max: 7, dur: [16, 24], o: .6, c: '#3A2A2A' }), 3, 9); every(s, () => butterfly(a, pick(['butterfly-a', 'butterfly-b']), [.05, .95, .45, .9]), 3, 9); } });
  scene($('#venue'), { fx: ['dust'], amb(a, s) { clouds(a, 2, [2, 12]); every(s, () => flock(a, { y: [.02, .14], bw: [10, 16], max: 5, dur: [16, 24], o: .4, c: '#4A3A30' }), 6, 14); } });
  scene($('#families'), { fx: ['gold'] });
  const foot = $('#footer');
  scene(foot, { fx: ['fireflies', 'embers'], amb(a, s) { every(s, () => shoot(a, .25), 3, 8); } });

  /* =================== PARALLAX (scroll everywhere; pointer on desktop) =================== */
  // d > 0 is in front (moves more), d < 0 is far away (moves less than the page)
  const DEPTH = [
    ['#hero .cx-amb', -.22], ['#hero .cpl', .03], ['#hero h1', -.18], ['#hero .hero-date', -.14],
    ['.cx-vista .hills', -.26], ['.cx-vista .pal', -.14], ['.cx-vista .chh', -.1], ['.cx-vista .pk', .05], ['.cx-vista .cl.a', .2], ['.cx-vista .cl.b', .15], ['.cx-vista .cx-amb', -.3],
    ['#venue .cx-amb', -.25], ['#footer .fs-pal', -.08], ['#footer .fs-hills', -.14], ['#footer .fs-bg', .05], ['#footer .fs-wis', .08], ['#venue .va', -.05], ['#families .f-deco', .04]
  ];
  const plx = [];
  // every scene layer carries its own depth (data-d) next to the list above
  $$('.sc [data-d], #hero [data-d], #invite [data-d]').forEach((el) => plx.push({ el, d: parseFloat(el.dataset.d), host: el.closest('article, #hero, #invite'), x: 0, y: 0 }));
  $$('.sc .cx-amb').forEach((el) => plx.push({ el, d: -.24, host: el.closest('article'), x: 0, y: 0 }));
  DEPTH.forEach(([sel, d]) => $$(sel).forEach((el) => { const host = el.closest('#hero, .cx-vista, article, section, footer, #invite') || el.parentElement; plx.push({ el, d, host, x: 0, y: 0 }); }));
  // a figure standing behind a front ground (hedge, petals) moves exactly with that ground, so scrolling never shows its hidden hem
  // front grounds (hedges, flower beds, shrubs) stand on the floor: they do not drift when scrolling, so nothing behind them peeks out
  plx.forEach((p) => { if (p.el.matches('.hedge-f, .beds-f, .shrub, .h-hedge')) p.d = 0; });
  const follow = (fig, ground) => { if (!fig || !ground) return; const g = plx.find((p) => p.el === ground); if (!g) return;
    for (let i = plx.length - 1; i >= 0; i--) if (plx[i].el === fig || fig.contains(plx[i].el)) plx.splice(i, 1);
    plx.push({ el: fig, d: g.d, host: g.host, x: 0, y: 0 }); };
  $$('.sc').forEach((sc) => { const g = $('.stage .hedge-f', sc); if (g) $$('.stage > .fig', sc).forEach((f) => follow(f, g)); });
  if (hero) { const hh = $('.h-hedge', hero); follow($('.cpl', hero), hh); const pt = $('.petals', hero); if (hh && pt) follow(pt, hh); }
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  if (FINE) addEventListener('pointermove', (e) => { tmx = e.clientX / innerWidth * 2 - 1; tmy = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  // phones: tilting the phone moves the layers (iOS asks permission inside the Tap to Open tap)
  let GYRO = false, b0 = null;
  const onTilt = (e) => { if (e.gamma == null) return; if (b0 == null) b0 = e.beta; GYRO = true; tmx = Math.max(-1, Math.min(1, e.gamma / 22)); tmy = Math.max(-1, Math.min(1, (e.beta - b0) / 22)); kick(); };
  if (!FINE && 'DeviceOrientationEvent' in window) {
    const listen = () => addEventListener('deviceorientation', onTilt, { passive: true });
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      const ask = () => { DeviceOrientationEvent.requestPermission().then((s) => { if (s === 'granted') listen(); }).catch(() => {}); removeEventListener('click', ask, true); };
      addEventListener('click', ask, true);
    } else listen();
    setInterval(() => { b0 = null; }, 20000);   // re-centre slowly so holding the phone differently does not leave the scene off-centre
  }

  /* =================== FIT: no decor or stage art over the event text, no empty gaps, at any screen size ===================
     Hanging decor (.top) pushes the text down until it clears; the stage (couple, deity, palace) moves up or down so its
     highest piece behind the text column starts just below the last line. Vertical positions use offsetTop (ignores the
     parallax transforms); horizontal overlap uses the drawn boxes. */
  const fitScenes = () => {
    // the Letter: the round medallion always sits exactly behind the Ganesha, on every screen
    { const g = $('#invite .gan'), m = $('#invite .iv-med');
      if (g && m && g.offsetHeight) { m.style.top = (g.offsetTop + g.offsetHeight / 2 - m.offsetHeight / 2).toFixed(1) + 'px'; m.style.left = (g.offsetLeft + g.offsetWidth / 2).toFixed(1) + 'px'; } }
    $$('.sc').forEach((sc) => {
      const card = $('.card', sc), stage = $('.stage', sc); if (!card || !stage) return;
      sc.style.removeProperty('--tp'); sc.style.removeProperty('--stm');
      const kids = Array.from(card.children).filter((k) => !k.classList.contains('glow') && k.offsetHeight);
      if (!kids.length) return;
      const colL = Math.min(...kids.map((k) => k.getBoundingClientRect().left)), colR = Math.max(...kids.map((k) => k.getBoundingClientRect().right));
      const over = (e, min) => { const r = e.getBoundingClientRect(); const o = Math.min(r.right, colR) - Math.max(r.left, colL); return o > Math.min(min, (colR - colL) * .3); };
      const yIn = (e, host) => { let y = 0, n = e; while (n && n !== host) { y += n.offsetTop; n = n.offsetParent; } return y; };
      // 1) hanging decor over the text column (corner vines excluded)
      const top = $('.top', sc);
      if (top) {
        let low = 0; $$('img.ly', top).forEach((im) => { if (im.matches('.wis, .bf') || !im.offsetHeight || !over(im, 60)) return; low = Math.max(low, yIn(im, sc) + im.offsetHeight * .92); });
        const textTop = Math.min(...kids.map((k) => yIn(k, sc))), need = low + 14 - textTop;
        if (need > 0) sc.style.setProperty('--tp', (parseFloat(getComputedStyle(sc).paddingTop) + need).toFixed(0) + 'px');
      }
      // 2) the stage: its highest piece behind the text column sits a little under the last line
      const textBot = Math.max(...kids.map((k) => yIn(k, sc) + k.offsetHeight));
      const stTop = yIn(stage, sc); let hi = Infinity;
      stage.querySelectorAll(':scope > picture > img.ly, :scope > .fig').forEach((e) => {
        if (e.matches('.bf') || e.offsetWidth < 40 || !e.offsetHeight || !over(e, 40)) return;
        let t = stTop + e.offsetTop; if (e.classList.contains('f-durga')) t -= e.offsetWidth * .3;   // her light spreads above her
        hi = Math.min(hi, t);
      });
      // a painted backdrop in the sky (wedding palace): its building starts data-top of the way down the picture
      const vista = $('.sky .w-vista', sc);
      if (vista && vista.offsetHeight) { const f = vista.currentSrc && /wed-w/.test(vista.currentSrc) ? .14 : .27; hi = Math.min(hi, yIn(vista, sc) + vista.offsetHeight * f); }
      if (hi === Infinity) return;
      const gap = innerWidth < 700 ? 6 : 14, shift = textBot + gap - hi;
      if (Math.abs(shift) > 4) sc.style.setProperty('--stm', (parseFloat(getComputedStyle(stage).marginTop) + shift).toFixed(0) + 'px');
    });
  };
  let fitT = 0; const fitSoon = () => { clearTimeout(fitT); fitT = setTimeout(fitScenes, 120); };
  // phones fire resize when the URL bar hides on scroll: refit only when the width (or a big height jump) changes
  let fitW = innerWidth, fitH = innerHeight;
  fitScenes(); addEventListener('resize', () => { if (innerWidth === fitW && Math.abs(innerHeight - fitH) < 160) return; fitW = innerWidth; fitH = innerHeight; fitSoon(); }, { passive: true }); addEventListener('load', fitSoon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
  $$('.sc .sky .w-vista').forEach((v) => v.addEventListener('load', fitSoon));
  $$('#invite .gan, #invite .iv-med').forEach((v) => v.addEventListener('load', fitSoon));

  /* =================== VISIBILITY + THE LOOP =================== */
  const io = new IntersectionObserver((es) => es.forEach((en) => { const s = en.target.__cx; if (!s) return; s.on = en.isIntersecting; en.target.classList.toggle('cx-on', s.on); (s.cfg.cls || []).forEach(() => {}); if (s.on) { s.timers.forEach((t) => { if (!t.next) t.next = performance.now() + rnd(t.a * 300, t.a * 1000); }); kick(); } }), { rootMargin: '10% 0px' });
  scenes.forEach((s) => { const t = s.ioHost || s.host; t.__cx = s; io.observe(t); if (s.ioHost) s.host.classList.add('cx-on'); });
  // hero: the stage carries the css hooks; mirror its visibility class onto it
  const ro = new ResizeObserver((es) => es.forEach((en) => fields.forEach((f) => { if (f.host === en.target) f.size(); })));
  fields.forEach((f) => ro.observe(f.host));

  let raf = 0, last = 0;
  const kick = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else kick(); });
  function loop(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now;
    let any = false;
    for (const s of scenes) {
      if (!s.on) continue; any = true;
      if (s.field) s.field.step(dt, t); if (s.back) s.back.step(dt, t);
      for (const tm of s.timers) if (now >= tm.next) { tm.next = now + rnd(tm.a, tm.b) * 1000; try { tm.fn(); } catch (e) {} }
    }
    if (gateField && gateField.host.isConnected) { gateField.step(dt, t); any = true; }
    // parallax
    mx += (tmx - mx) * .06; my += (tmy - my) * .06;
    const vh = innerHeight, rects = new Map();
    for (const p of plx) {
      const s = p.host && (p.host.__cx || (p.host.closest('#hero') && hero.__cx)); if (s && !s.on) continue;
      let r = rects.get(p.host); if (!r) { r = p.host.getBoundingClientRect(); rects.set(p.host, r); }
      const isHero = p.host === hero, off = isHero ? Math.max(-vh, Math.min(0, r.top)) : Math.max(-vh, Math.min(vh, r.top + r.height / 2 - vh / 2));
      const live = FINE || GYRO, y = off * p.d + (live ? -my * p.d * 60 : 0), x = live ? -mx * p.d * 110 : 0;
      if (Math.abs(y - p.y) > .2 || Math.abs(x - p.x) > .2) { p.y = y; p.x = x; if (p.bx == null) { const t = (getComputedStyle(p.el).translate || 'none').split(' '); p.bx = t[0] === 'none' ? '0px' : t[0]; p.by = t[1] || '0px'; } p.el.style.translate = 'calc(' + p.bx + ' + ' + x.toFixed(1) + 'px) calc(' + p.by + ' + ' + y.toFixed(1) + 'px)'; }
    }
    if (any) raf = requestAnimationFrame(loop);
  }

  /* =================== INTERACTION: touch or click scatters petals; the pointer brushes them aside =================== */
  const hit = (e) => e.target.closest && !e.target.closest('a,button,input,iframe,select,textarea,.map-card,#indexSheet');
  for (const f of fields) {
    const h = f.host;
    h.addEventListener('pointerdown', (e) => { if (!hit(e) || !f.types.some((k) => P[k].m === 'fall' || P[k].m === 'wander' || P[k].m === 'float')) return; const r = f.cv.getBoundingClientRect(); f.spawnBurst(e.clientX - r.left, e.clientY - r.top, innerWidth < 700 ? 12 : 18); kick(); }, { passive: true });
    if (FINE) { h.addEventListener('pointermove', (e) => { const r = f.cv.getBoundingClientRect(); f.px = e.clientX - r.left; f.py = e.clientY - r.top; }, { passive: true }); h.addEventListener('pointerleave', () => { f.px = f.py = -9999; }); }
  }

  /* =================== THE DOORWAY =================== */
  let gateField = null;
  const gate = $('#gate');
  if (gate) {
    const sc = $('.g-scene', gate), gg = $('.g-gar', gate);
    if (gg && HAS.garland) { let h = ''; for (let i = 0; i < 7; i++) h += pic('garland', [108, 240], '40px', '', 240, 2575).replace(' loading="lazy"', ''); gg.innerHTML = h; }
    if (sc) { gateField = new Field(sc, ['blossom', 'rose', 'motes'], false); gateField.cv.classList.add('g-fx'); ro.observe(sc); kick(); }
    // the courtyard breathes with the pointer / the tilt of the phone: far palace a little, tree and urns more
    const GL = [['.g-cam', -10, -6], ['.g-tree', 26, 10], ['.g-tree2', 22, 8], ['.g-urn.l', 34, 12], ['.g-urn.r', 34, 12], ['.g-plq', -6, -4], ['.g-rays', -14, -6]]
      .map(([q, x, y]) => ({ el: $(q, gate), x, y })).filter((o) => o.el);
    // where the palace gateway sits in each painting (fractions of the image); the camera flies into it on Open
    const DOOR = { p: [.493, .655], w: [.497, .668] };
    const cam = $('.g-cam', gate), bgi = $('.g-bg', gate);
    const aimDoor = () => {
      if (!cam || !bgi || !bgi.naturalWidth) return;
      const W = cam.clientWidth, H = cam.clientHeight, iw = bgi.naturalWidth, ih = bgi.naturalHeight, k = Math.max(W / iw, H / ih);
      const f = /gate-w/.test(bgi.currentSrc || bgi.src) ? DOOR.w : DOOR.p;
      const x = (W - iw * k) * .5 + f[0] * iw * k, y = (H - ih * k) * 1 + f[1] * ih * k;   // object-position 50% 100%
      cam.style.setProperty('--ox', x.toFixed(1) + 'px'); cam.style.setProperty('--oy', y.toFixed(1) + 'px');
    };
    if (bgi) { bgi.complete ? aimDoor() : bgi.addEventListener('load', aimDoor); addEventListener('resize', aimDoor, { passive: true }); }
    let gx = 0, gy = 0;
    const gstep = () => {
      if (!gate.isConnected) return;
      gx += (tmx - gx) * .06; gy += (tmy - gy) * .06;
      GL.forEach((o) => { o.el.style.setProperty('--px', (gx * o.x).toFixed(2) + 'px'); o.el.style.setProperty('--py', (gy * o.y).toFixed(2) + 'px'); });
      requestAnimationFrame(gstep);
    };
    requestAnimationFrame(gstep);
    // butterflies and a hummingbird visit the courtyard while the guest reads the names
    if (sc) {
      const t1 = setInterval(() => { if (!gate.isConnected) return clearInterval(t1); butterfly(sc, Math.random() < .5 ? 'butterfly-a' : 'butterfly-b', [.05, .95, .45, .9]); }, 3800);
      setTimeout(() => butterfly(sc, 'butterfly-a', [.1, .6, .5, .85]), 1600);
      const t2 = setInterval(() => { if (!gate.isConnected) return clearInterval(t2); hummingbird(sc, [[.22, .3], [.7, .42], [.35, .2]]); }, 9000);
      setTimeout(() => hummingbird(sc, [[.25, .32], [.68, .4], [.4, .22]]), 3200);
    }
    new MutationObserver(() => {
      if (gate.classList.contains('opening') && !gate.classList.contains('skip') && gateField && !gateField.burstDone) {
        gateField.burstDone = true; const W = gateField.W, Hh = gateField.H;
        setTimeout(() => { for (let i = 0; i < 4; i++) setTimeout(() => { gateField.spawnBurst(W / 2 + rnd(-20, 20), Hh * rnd(.45, .7), 16); }, i * 160); }, 350);
      }
    }).observe(gate, { attributes: true, attributeFilter: ['class'] });
  }

  /* =================== TEXT: words and letters arrive, then light passes through them =================== */
  const seg = (window.Intl && Intl.Segmenter) ? new Intl.Segmenter(root.lang || 'en', { granularity: 'grapheme' }) : null;
  function split(el, mode, d0) {
    if (!el || el.classList.contains('cx-split')) return;
    // a flex or grid heading would turn every word into its own item (no wrapping): keep the words in one inline box
    if (/flex|grid/.test(getComputedStyle(el).display)) { const box = document.createElement('span'); box.className = 'cx-box'; while (el.firstChild) box.append(el.firstChild); el.append(box); }
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const txt = n.nodeValue; if (!txt.trim()) return;
          const frag = document.createDocumentFragment();
          if (mode === 'ch') {
            const parts = seg ? Array.from(seg.segment(txt), (x) => x.segment) : Array.from(txt);
            parts.forEach((ch) => { if (ch === ' ') { frag.append(' '); return; } const s = document.createElement('span'); s.className = 'cx-ch'; s.style.setProperty('--i', i++); s.textContent = ch; frag.append(s); });
          } else {
            txt.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { frag.append(w); return; } const s = document.createElement('span'); s.className = 'cx-w'; s.style.setProperty('--i', i++); s.textContent = w; frag.append(s); });
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && n.tagName !== 'svg' && n.tagName !== 'SVG') walk(n);
      });
    };
    walk(el); el.classList.add('cx-split'); el.__n = i; if (d0) el.style.setProperty('--d0', d0 + 'ms');
    if (el.closest('.night, #footer')) el.classList.add('cx-night');
  }
  // .cx-in starts the arrival; .cx-done (when the last word has landed) hands the spans over to the light pass
  const reveal = (el) => { if (el.classList.contains('cx-in')) return; el.classList.add('cx-in'); const d0 = parseFloat(el.style.getPropertyValue('--d0')) || 0, per = el.querySelector('.cx-ch') ? 55 : 85; setTimeout(() => el.classList.add('cx-done'), d0 + (el.__n || 1) * per + 1200); };
  const glint = (el) => { if (!el.classList.contains('cx-done')) return; el.classList.remove('cx-glint'); void el.offsetWidth; el.classList.add('cx-glint'); setTimeout(() => el.classList.remove('cx-glint'), 1500 + (el.__n || 1) * 70); };
  // the hero names: letter by letter (English), word by word (Marathi keeps its conjuncts whole) when the doors open
  const nms = $$('#hero h1 .nm');
  nms.forEach((n, k) => split(n, MR ? 'w' : 'ch', 1500 + k * 380));
  const revealHero = () => { nms.forEach(reveal); setTimeout(() => nms.forEach(glint), 4800); };
  if (root.classList.contains('opened')) revealHero(); else new MutationObserver((m, o) => { if (root.classList.contains('opened')) { o.disconnect(); revealHero(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  setInterval(() => { if (hero && hero.__cx && hero.__cx.on) nms.forEach(glint); }, 9000);
  // the gate names
  const gn = $('#gate .g-names');
  if (gn && NAMES[0]) {
    const t = document.createElement('span'); t.className = 't'; t.append(NAMES[0] + ' '); const am = document.createElement('span'); am.className = 'amp'; am.textContent = NAMES[1] || '&'; t.append(am, ' ' + NAMES[2]);
    gn.textContent = ''; gn.append(t); const sub = $('#gate .g-sub'); if (sub) sub.textContent = NAMES[3].trim();
    split(t, MR ? 'w' : 'ch', 1500); requestAnimationFrame(() => reveal(t)); setTimeout(() => glint(t), 4300);
    const gl = setInterval(() => { if (!gn.isConnected) return clearInterval(gl); glint(t); }, 6500);
  }
  // headings: word by word as they come into view, with one pass of light; event titles get a drawn flourish
  const HEADS = '.ev-h2, #events .ev-t, #venue .folio, #families .folio, #invite .c-name, #invite .c-bo, .v-place, .fam h3, .f-names > span, .f-bo, .cd-u';
  const heads = $$(HEADS);
  heads.forEach((h) => split(h, 'w', 0));
  $$('#events .ev-t').forEach((h) => { h.style.position = 'relative'; h.insertAdjacentHTML('beforeend', '<svg class="cx-flour" viewBox="0 0 120 14" aria-hidden="true" focusable="false"><path pathLength="1" d="M2 7C26 7 34 2 52 7C56 8 58 10 60 7C62 4 64 6 68 7C86 12 94 7 118 7"/></svg>'); });
  const hio = new IntersectionObserver((es) => es.forEach((en) => { if (!en.isIntersecting) return; hio.unobserve(en.target); reveal(en.target); setTimeout(() => glint(en.target), 1500 + (en.target.__n || 1) * 85); }), { rootMargin: '0px 0px -12% 0px', threshold: .2 });
  heads.forEach((h) => hio.observe(h));
  const loving = $$('#invite .c-name, .f-names > span');
  setInterval(() => loving.forEach((el) => { const r = el.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) glint(el); }), 8000);
  // the countdown seconds catch the light as they change
  const ss = $('#cdSs'); if (ss) new MutationObserver(() => { ss.classList.remove('cx-tick'); void ss.offsetWidth; ss.classList.add('cx-tick'); }).observe(ss, { childList: true, characterData: true, subtree: true });

  /* =================== THE LAST PAGES: painted places on the venue cards, the palace at dusk behind the closing names =================== */
  { const st = $$('#venue .stop');
    if (st[0]) st[0].insertAdjacentHTML('afterbegin', '<div class="v-art" aria-hidden="true">' + pic('cluster-b', [300, 640], '140px', 'ly vf l', 640, 632) + pic('cluster-b', [300, 640], '140px', 'ly vf r', 640, 632) + '</div>');
    if (st[1]) st[1].insertAdjacentHTML('afterbegin', '<div class="v-art" aria-hidden="true">' + pic('cluster-b', [300, 640], '140px', 'ly vf l', 640, 632) + pic('cluster-b', [300, 640], '140px', 'ly vf r', 640, 632) + '</div>'); }
  { const fm = $$('#families .fam'); fm.forEach((x) => x.insertAdjacentHTML('afterbegin', '<div class="f-deco" aria-hidden="true">' + pic('wisteria', [400, 800], '180px', 'ly fw l', 800, 904) + pic('wisteria', [400, 800], '180px', 'ly fw r', 800, 904) + '</div>')); }
  { const b1 = $('#footer .band1'); if (b1) b1.insertAdjacentHTML('afterbegin', '<div class="f-scene" aria-hidden="true">' + pic('hills', [1000, 2000], '110vw', 'ly fs-hills', 2000, 369) + pic('palace-w', [900, 1800, 2700], '(min-width:1024px) 90vw, 170vw', 'ly fs-pal', 2700, 1021) + pic('bougain', [300, 600], '(min-width:1024px) 20vw, 42vw', 'ly fs-bg l', 600, 1040) + pic('bougain', [300, 600], '(min-width:1024px) 20vw, 42vw', 'ly fs-bg r', 600, 1040) + pic('wisteria', [400, 800], '(min-width:1024px) 22vw, 44vw', 'ly fs-wis l', 800, 904) + pic('wisteria', [400, 800], '(min-width:1024px) 22vw, 44vw', 'ly fs-wis r', 800, 904) + '</div>'); }

  /* =================== INTROS: each scene builds itself once, the first time it comes into view =================== */
  const introIO = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { introIO.unobserve(en.target); en.target.classList.add('cx-intro'); } }), { rootMargin: '0px 0px -22% 0px' });
  $$('.sc, #invite').forEach((s) => introIO.observe(s));
  const heroIntro = () => setTimeout(() => hero && hero.classList.add('cx-intro'), 250);
  if (root.classList.contains('opened')) heroIntro(); else new MutationObserver((m, o) => { if (root.classList.contains('opened')) { o.disconnect(); heroIntro(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  // bride and groom: a turning medallion behind each, roses at their feet, and they step in one after the other
  $$('#invite figure').forEach((fg, i) => {
    fg.insertAdjacentHTML('afterbegin', pic('medallion', [400, 800], '300px', 'medal', 800, 799).replace('<picture>', '<picture aria-hidden="true">'));
    fg.insertAdjacentHTML('beforeend', pic('cluster-b', [300, 640], '150px', 'roses l', 640, 632) + pic('cluster-b', [300, 640], '150px', 'roses r', 640, 632));
    new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); setTimeout(() => fg.classList.add('cx-in2'), 120 * i); } }, { rootMargin: '0px 0px -18% 0px' }).observe(fg);
  });

  /* =================== THE COUNTDOWN: a turning gold medallion holds the days, three rings run the hours, minutes and seconds =================== */
  const cd = $('#countdown');
  const TARGET = Date.UTC(2026, 11, 30, 12, 5, 0);   // 30 Dec 2026, 5:35 PM IST, the same moment as CONFIG.TARGET
  if (cd && TARGET - Date.now() > 0) {
    const lab = $$('#cdHms .cd-lab').map((e) => e.textContent.trim());
    const dl = MR ? 'दिवस' : 'Days';
    const ring = (k, i) => '<div class="cx-ring" data-k="' + k + '"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="dots" cx="50" cy="50" r="49"/><circle class="tr" cx="50" cy="50" r="42"/><circle class="pr" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><b>00</b><span>' + (lab[i] || '') + '</span></div>';
    cd.classList.add('cx-grand');
    cd.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="cxGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF1C2"/><stop offset=".5" stop-color="#E7B95A"/><stop offset="1" stop-color="#B8893B"/></linearGradient></defs></svg>' +
      '<div class="cx-cd" aria-hidden="true"><div class="cx-med"><div class="halo2"></div>' + pic('medallion', [400, 800], 'min(78vw,400px)', '', 800, 800).replace(' loading="lazy"', '') +
      '<svg class="prog" viewBox="0 0 100 100"><circle class="pr" cx="50" cy="50" r="48" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg><div class="core"><b class="d">0</b><span class="dl">' + dl + '</span></div></div>' +
      '<div class="cx-rings">' + ring('h', 0) + ring('m', 1) + ring('s', 2) + '</div></div>');
    // decor: marigold toran across the top, standing lamps at the sides, lotuses and a row of diyas along the bottom
    const diyas = Array.from({ length: 7 }, (_, k) => '<span class="cd-diya" style="--i:' + k + '">' + pic('diya', [96, 160], '72px', '', 160, 120) + '<i></i></span>').join('');
    cd.insertAdjacentHTML('afterbegin', '<div class="cd-deco" aria-hidden="true">' + pic('toran-field', [420, 760, 1440], 'min(100vw,760px)', 'cd-toran', 1440, 468) +
      '<span class="cd-lamp l">' + pic('lantern', [80, 160], '90px', '', 160, 992) + '</span><span class="cd-lamp r">' + pic('lantern', [80, 160], '90px', '', 160, 992) + '</span>' +
      pic('lotus', [160, 320], '24vw', 'cd-lotus l', 320, 226) + pic('lotus', [160, 320], '24vw', 'cd-lotus r', 320, 226) + '<div class="cd-diyas">' + diyas + '</div></div>');
    let counting = false, daysNow = 0;
    const D = $('.cx-med .d', cd), DP = $('.cx-med .pr', cd), R = $$('.cx-ring', cd).map((r) => ({ b: $('b', r), p: $('.pr', r) }));
    const pad = (n) => String(n).padStart(2, '0');
    const loc = (s) => MR ? s.replace(/\d/g, (d) => '०१२३४५६७८९'[d]) : s;
    const tick = () => {
      const ms = Math.max(0, TARGET - Date.now()), s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
      if (!counting) D.textContent = loc(String(d)); daysNow = d; DP.style.strokeDashoffset = (100 - Math.min(100, (60 - Math.min(60, d)) / 60 * 100)).toFixed(2);
      [[h, 24], [m, 60], [sec, 60]].forEach(([v, n], i) => { const t = loc(pad(v)); if (R[i].b.textContent !== t) { R[i].b.textContent = t; R[i].b.classList.remove('cx-tick'); void R[i].b.offsetWidth; R[i].b.classList.add('cx-tick'); } R[i].p.style.strokeDashoffset = (100 - v / n * 100).toFixed(2); });
    };
    tick(); setInterval(tick, 1000);
    // intro, once, when the page first comes into view: the toran drops, the medallion turns in, the rings rise, the days count up, the diyas light one by one
    if (root.classList.contains('mo') && 'IntersectionObserver' in window) {
      const io2 = new IntersectionObserver((es) => {
        if (!es[0].isIntersecting) return; io2.disconnect(); cd.classList.add('cx-in');
        counting = true; const t1 = performance.now(), to = daysNow;
        const up = (now) => { const k = Math.min(1, (now - t1 - 500) / 1500), e = k <= 0 ? 0 : 1 - Math.pow(1 - k, 3); D.textContent = loc(String(Math.round(to * e))); if (k < 1) requestAnimationFrame(up); else { counting = false; tick(); } };
        D.textContent = loc('0'); requestAnimationFrame(up);
      }, { threshold: .3 });
      io2.observe(cd);
    } else cd.classList.add('cx-in');
  }

  kick();
})();

/* map-fit: Google's embed paints its map only at the size the frame had when it loaded.
   Load it once the frame is near view and laid out, and reload it when its size changes. */
(() => {
  const f = document.querySelector('#mapCard iframe'); if (!f) return;
  const box = f.parentElement, url = f.dataset.src || f.src; let w0 = 0, h0 = 0, tm = 0;
  const load = () => { const r = box.getBoundingClientRect(); if (r.width < 50 || r.height < 50) return; w0 = r.width; h0 = r.height; f.src = url; };
  if (!('IntersectionObserver' in window)) { load(); return; }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !w0) { load(); if (w0) io.disconnect(); } }, { rootMargin: '600px 0px' });
  io.observe(box);
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    if (!w0) return; clearTimeout(tm);
    tm = setTimeout(() => { const r = box.getBoundingClientRect(); if (Math.abs(r.width - w0) > 24 || Math.abs(r.height - h0) > 24) { w0 = r.width; h0 = r.height; f.src = 'about:blank'; requestAnimationFrame(() => { f.src = url; }); } }, 350);
  }).observe(box);
})();
