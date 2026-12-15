// ardeshir.org — theme toggle, active section highlight, mycelium canvas.
// Theme + canvas ported from univrs.io/js/main.js (canonical source).
(() => {
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-toggle');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');

  const setTheme = (theme, persist) => {
    root.setAttribute('data-theme', theme);
    if (persist) localStorage.setItem('theme', theme);
    if (toggle) {
      toggle.textContent = theme === 'dark' ? '☀️' : '🌙';
      toggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
    }
  };
  setTheme(localStorage.getItem('theme') || (prefersDark.matches ? 'dark' : 'light'), false);
  toggle?.addEventListener('click', () =>
    setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true));
  prefersDark.addEventListener('change', (e) => {
    if (!localStorage.getItem('theme')) setTheme(e.matches ? 'dark' : 'light', false);
  });

  // Decisions menu (<details>): close on Escape, outside click, or after picking a decision.
  const menu = document.querySelector('.nav__menu');
  if (menu) {
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) menu.open = false; });
    document.addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
  }

  // Highlight the nav entry of the section in view (an ADR lights up the Decisions menu).
  const links = new Map([...document.querySelectorAll('.nav__links a[href^="#"]')].map((a) => [a.hash.slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.remove('active'));
      const a = links.get(e.target.id);
      if (a) a.classList.add('active');
      menu?.classList.toggle('active', !!a && menu.contains(a));
    });
  }, { rootMargin: '-40% 0px -55% 0px' });
  links.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });

  // Mycelial network canvas.
  const canvas = document.getElementById('mycelium-canvas');
  if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  let nodes = [];
  let frame;

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = Math.floor((canvas.width * canvas.height) / 25000);
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 2 + 1,
      phase: Math.random() * Math.PI * 2,
    }));
  };

  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const rgb = root.getAttribute('data-theme') === 'light' ? '185, 160, 108' : '232, 194, 90';
    const t = Date.now() * 0.001;
    const maxDist = 150;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      a.x += a.vx;
      a.y += a.vy;
      if (a.x < 0 || a.x > canvas.width) a.vx *= -1;
      if (a.y < 0 || a.y > canvas.height) a.vy *= -1;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d < maxDist) {
          ctx.strokeStyle = `rgba(${rgb}, ${((1 - d / maxDist) * 0.3).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(${rgb}, 0.6)`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r * (Math.sin(t * 2 + a.phase) * 0.3 + 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    frame = requestAnimationFrame(draw);
  };

  resize();
  draw();
  window.addEventListener('resize', () => { cancelAnimationFrame(frame); resize(); draw(); });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) draw();
  });
})();
