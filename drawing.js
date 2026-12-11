(() => {
  'use strict';
  const image = document.getElementById('rome-drawing');
  const canvas = document.getElementById('rome-particles');
  const replay = document.getElementById('replay-drawing');
  const figure = document.getElementById('rome');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!image || !canvas || !replay || !figure || !window.IntersectionObserver || reduceMotion.matches) return;
  const context = canvas.getContext('2d');
  if (!context) return;
  let points = [];
  let frame = 0;
  let running = false;

  function finish() {
    cancelAnimationFrame(frame);
    running = false;
    figure.classList.remove('is-drawing');
    canvas.hidden = true;
    replay.disabled = false;
  }

  function play() {
    if (running || reduceMotion.matches || document.hidden) return;
    running = true;
    replay.disabled = true;
    canvas.hidden = false;
    figure.classList.add('is-drawing');
    let start;
    const duration = 1500;
    const draw = (now) => {
      if (start === undefined) start = now;
      const progress = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - progress, 3);
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const dot of points) {
        const x = dot.x + dot.dx * (1 - ease);
        const y = dot.y + dot.dy * (1 - ease);
        context.globalAlpha = Math.min(1, progress * 4) * dot.opacity;
        context.fillStyle = dot.color;
        context.beginPath();
        context.arc(x, y, dot.radius, 0, 2 * Math.PI);
        context.fill();
      }
      context.globalAlpha = 1;
      if (progress < 1) frame = requestAnimationFrame(draw);
      else finish();
    };
    frame = requestAnimationFrame(draw);
  }

  async function prepare() {
    try {
      if (!image.complete) {
        await new Promise((resolve, reject) => {
          image.addEventListener('load', resolve, { once: true });
          image.addEventListener('error', reject, { once: true });
        });
      }
      if (!image.naturalWidth) return;
      await image.decode();
      if (reduceMotion.matches) return;
      canvas.width = 900;
      canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
      const sample = document.createElement('canvas');
      sample.width = canvas.width;
      sample.height = canvas.height;
      const sampleContext = sample.getContext('2d', { willReadFrequently: true });
      if (!sampleContext) return;
      sampleContext.drawImage(image, 0, 0, sample.width, sample.height);
      const data = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
      for (let y = 0; y < sample.height; y += 4) {
        for (let x = 0; x < sample.width; x += 4) {
          const i = (y * sample.width + x) * 4;
          const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
          if (brightness > 242 || data[i + 3] < 100) continue;
          const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const noise = seed - Math.floor(seed);
          points.push({
            x, y,
            dx: (noise - .5) * 115,
            dy: -35 - noise * 55,
            radius: 0.65 + (255 - brightness) / 180,
            opacity: .45 + (255 - brightness) / 460,
            color: `rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})`,
          });
        }
      }
      replay.hidden = false;
      replay.addEventListener('click', play);
      const observer = new IntersectionObserver((entries) => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect();
          play();
        }
      }, { threshold: .3 });
      observer.observe(figure);
      reduceMotion.addEventListener('change', () => {
        if (reduceMotion.matches) { finish(); replay.hidden = true; }
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && running) finish();
      });
    } catch {
      // The static illustration remains available if decoding or sampling fails.
      finish();
    }
  }
  prepare();
})();
