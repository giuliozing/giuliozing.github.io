(() => {
  'use strict';
  const image = document.getElementById('rome-drawing');
  const canvas = document.getElementById('rome-particles');
  const figure = document.getElementById('rome');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!image || !figure) return;
  const context = canvas ? canvas.getContext('2d') : null;
  const stage = figure.querySelector('.drawing-stage');
  let points = [];
  let frame = 0;
  let running = false;
  let ready = false;
  let hasPlayed = false;
  let startTimer;

  function revealStaticImage() {
    clearTimeout(startTimer);
    cancelAnimationFrame(frame);
    running = false;
    hasPlayed = true;
    figure.classList.remove('is-drawing');
    if (canvas) canvas.hidden = true;
    image.style.opacity = '1';
    figure.dataset.animationState = 'static';
  }

  function isVisible() {
    const rect = stage.getBoundingClientRect();
    const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
    const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
    return rect.width > 0 && rect.height > 0 && width * height / (rect.width * rect.height) >= .65;
  }

  function queueAutomaticPlay() {
    clearTimeout(startTimer);
    if (!ready || hasPlayed || document.hidden || reduceMotion.matches || !isVisible()) return;
    startTimer = setTimeout(() => {
      if (!hasPlayed) play();
    }, 200);
  }

  function finish() {
    cancelAnimationFrame(frame);
    running = false;
    figure.classList.remove('is-drawing');
    canvas.hidden = true;
    image.style.opacity = hasPlayed ? '1' : '0';
    if (ready) figure.dataset.animationState = hasPlayed ? 'complete' : 'ready';
  }

  function play() {
    if (!ready || running || reduceMotion.matches || document.hidden || !isVisible()) return;
    clearTimeout(startTimer);
    hasPlayed = true;
    running = true;
    figure.dataset.animationState = 'playing';
    image.style.opacity = '0';
    context.clearRect(0, 0, canvas.width, canvas.height);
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
      if (reduceMotion.matches || !context || !stage || !window.IntersectionObserver) {
        revealStaticImage();
        return;
      }
      canvas.width = 900;
      canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
      const sample = document.createElement('canvas');
      sample.width = canvas.width;
      sample.height = canvas.height;
      const sampleContext = sample.getContext('2d', { willReadFrequently: true });
      if (!sampleContext) {
        revealStaticImage();
        return;
      }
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
      ready = true;
      figure.dataset.animationState = 'ready';

      const observer = new IntersectionObserver((entries) => {
        const visible = entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .65);
        if (visible) queueAutomaticPlay();
        else {
          clearTimeout(startTimer);
          if (running) { hasPlayed = false; finish(); }
        }
      }, { threshold: [0, .65] });
      observer.observe(stage);
      reduceMotion.addEventListener('change', () => {
        if (reduceMotion.matches) {
          revealStaticImage();
        } else {
          queueAutomaticPlay();
        }
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          clearTimeout(startTimer);
          if (running) { hasPlayed = false; finish(); }
        } else queueAutomaticPlay();
      });
    } catch {
      // Reveal a fallback only after the complete image has downloaded.
      if (image.complete && image.naturalWidth) revealStaticImage();
    }
  }
  prepare();
})();
