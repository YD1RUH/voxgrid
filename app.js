(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lang = document.documentElement.lang === 'en' ? 'en' : 'id';

  const hud = document.querySelector('.hud');
  new ResizeObserver(() => document.documentElement.style.setProperty('--hud-h', `${hud.offsetHeight}px`)).observe(hud);

  const utc = document.getElementById('utc');
  const tick = () => { utc.textContent = new Date().toISOString().slice(11, 19); };
  tick();
  setInterval(tick, 1000);

  // typed lines in the hero
  const typed = document.getElementById('typed');
  const LINES = {
    id: ['ALFA-1 > MISI: titik kumpul aman, menunggu arahan.', 'POSISI >> MARKER >> ZONA >> CHAT >> SUARA', 'DIENKRIPSI DI PERANGKAT. SERVER HANYA MENERUSKAN.', 'SOS DITERIMA ... OPERATOR MENGUNCI PETA'],
    en: ['ALFA-1 > MISSION: rally point clear, awaiting orders.', 'POSITION >> MARKER >> ZONE >> CHAT >> VOICE', 'ENCRYPTED ON THE DEVICE. THE SERVER ONLY RELAYS.', 'SOS RECEIVED ... OPERATOR LOCKS THE MAP']
  }[lang];
  if (still) typed.textContent = LINES[0];
  else {
    let line = 0, pos = 0, step = 1;
    const type = () => {
      pos += step;
      typed.textContent = LINES[line].slice(0, pos);
      let wait = step > 0 ? 55 : 22;
      if (pos >= LINES[line].length) { step = -1; wait = 1900; }
      else if (pos <= 0) { step = 1; line = (line + 1) % LINES.length; }
      setTimeout(type, wait);
    };
    typed.textContent = '';
    type();
  }

  // lightbox
  const box = document.getElementById('lightbox');
  const full = box.querySelector('img');
  const open = (img) => { full.src = img.dataset.full || img.src; full.alt = img.alt; box.showModal(); };
  document.querySelectorAll('[data-zoom]').forEach((img) => {
    img.tabIndex = 0;
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(img); });
  });
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });

  // reveal on scroll
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !still) {
    const seen = new IntersectionObserver((list) => list.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
    }), { threshold: 0.08 });
    items.forEach((el) => seen.observe(el));
  } else items.forEach((el) => el.classList.add('in'));

  // contact: price and demo requests go out through the address in contact.js
  const form = document.getElementById('request');
  const cfg = window.VOXGRID_CONTACT || {};
  const need = document.getElementById('need');
  const warn = document.getElementById('contact-warn');
  if (!cfg.email && !cfg.whatsapp && warn) warn.hidden = false;
  const direct = document.getElementById('direct');
  if (direct) {
    if (cfg.whatsapp) direct.insertAdjacentHTML('beforeend', `<a class="btn alt" href="https://wa.me/${cfg.whatsapp}" target="_blank" rel="noopener">WhatsApp +${cfg.whatsapp}</a>`);
    if (cfg.email) direct.insertAdjacentHTML('beforeend', `<a class="btn alt" href="mailto:${cfg.email}">${cfg.email}</a>`);
  }
  document.querySelectorAll('[data-need]').forEach((a) => a.addEventListener('click', () => {
    if (need) need.value = a.dataset.need;
    const pack = a.dataset.pack, field = document.getElementById('message');
    if (pack && field && !field.value) field.value = pack;
  }));
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const subject = `VoxGrid: ${data.get('need')}`;
    const text = [`${lang === 'en' ? 'Name' : 'Nama'}: ${data.get('name')}`,
      `${lang === 'en' ? 'Organisation' : 'Organisasi'}: ${data.get('org') || '-'}`,
      `${lang === 'en' ? 'Contact' : 'Kontak'}: ${data.get('reach')}`,
      `${lang === 'en' ? 'Team size' : 'Jumlah pengguna'}: ${data.get('users') || '-'}`, '', data.get('message') || ''].join('\n');
    if (cfg.whatsapp) location.href = `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(subject + '\n\n' + text)}`;
    else if (cfg.email) location.href = `mailto:${cfg.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  });


  // Backsound. Browsers allow sound only after an interaction, so it starts on the first one.
  // It pauses while the trailer plays.
  const music = document.getElementById('theme');
  const button = document.getElementById('music');
  const slider = document.getElementById('music-vol');
  const videos = [...document.querySelectorAll('video')];
  const silent = () => videos.every((v) => v.paused);
  const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* optional */ } };
  let wanted = load('music') !== 'off';
  slider.value = load('music-vol') ?? slider.value;
  const volume = () => { music.volume = (slider.value / 100) ** 2; };
  const label = () => {
    button.setAttribute('aria-pressed', String(wanted));
    // TAP: the browser is still waiting for a first interaction
    button.textContent = !wanted ? '♫ OFF' : music.paused && silent() ? '♫ TAP' : '♫ ON';
  };
  const sync = () => {
    if (wanted && silent()) music.play().then(label, label);
    else music.pause();
    label();
  };
  button.addEventListener('click', () => {
    if (!(wanted && music.paused && silent())) wanted = !wanted;
    keep('music', wanted ? 'on' : 'off');
    sync();
  });
  slider.addEventListener('input', () => { keep('music-vol', slider.value); volume(); });
  const unlock = (e) => {
    if (e.target !== button && !videos.includes(e.target) && wanted && music.paused) sync();
  };
  for (const type of ['pointerup', 'keydown', 'touchend']) addEventListener(type, unlock, { capture: true, passive: true });
  for (const video of videos) for (const type of ['play', 'pause', 'ended']) video.addEventListener(type, sync);
  volume();
  sync();

  // background: a grid map with team positions, and packets running along routes
  const canvas = document.getElementById('scene');
  const g = canvas.getContext('2d');
  let w = 0, h = 0, nodes = [], packets = [], pulses = [], last = 0;

  const resize = () => {
    w = canvas.width = innerWidth;
    h = canvas.height = innerHeight;
    const count = Math.max(8, Math.min(28, Math.round(w * h / 60000)));
    nodes = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, ph: Math.random() * 6.28 }));
    packets = [];
    pulses = [];
    draw(0);
  };
  const near = (a) => nodes.filter((n) => n !== a).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y)).slice(0, 2);

  const draw = (t) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(150, 224, 246, 0.10)';
    for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) g.fillRect(x, y, 1.5, 1.5);
    g.strokeStyle = 'rgba(150, 224, 246, 0.07)';
    g.lineWidth = 1;
    g.beginPath();
    nodes.forEach((n) => near(n).forEach((m) => { g.moveTo(n.x, n.y); g.lineTo(m.x, m.y); }));
    g.stroke();
    nodes.forEach((n) => {
      g.strokeStyle = 'rgba(150, 224, 246, 0.5)';
      g.strokeRect(n.x - 4, n.y - 4, 8, 8);
      g.fillStyle = 'rgba(150, 224, 246, 0.35)';
      g.fillRect(n.x - 1.5, n.y - 1.5, 3, 3);
    });
    pulses.forEach((p) => {
      g.strokeStyle = `rgba(255, 186, 70, ${0.5 * (1 - p.t)})`;
      g.beginPath();
      g.arc(p.x, p.y, 6 + p.t * 70, 0, 6.283);
      g.stroke();
    });
    packets.forEach((p) => {
      g.fillStyle = '#ffba46';
      g.fillRect(p.from.x + (p.to.x - p.from.x) * p.t - 2, p.from.y + (p.to.y - p.from.y) * p.t - 2, 4, 4);
    });
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    if (now - last < 50) return;
    last = now;
    if (packets.length < 6 && Math.random() < 0.1) {
      const from = nodes[Math.random() * nodes.length | 0];
      packets.push({ from, to: near(from)[Math.random() * 2 | 0], t: 0 });
    }
    if (pulses.length < 2 && Math.random() < 0.01) {
      const n = nodes[Math.random() * nodes.length | 0];
      pulses.push({ x: n.x, y: n.y, t: 0 });
    }
    packets.forEach((p) => { p.t += 0.03; });
    pulses.forEach((p) => { p.t += 0.015; });
    packets = packets.filter((p) => p.t < 1);
    pulses = pulses.filter((p) => p.t < 1);
    draw(now);
  };

  addEventListener('resize', resize);
  resize();
  if (!still) requestAnimationFrame(frame);
})();
