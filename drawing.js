(() => {
  'use strict';
  const image = document.getElementById('rome-drawing');
  const canvas = document.getElementById('rome-particles');
  const figure = document.getElementById('rome');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!image || !figure) return;
  const context = canvas ? canvas.getContext('2d') : null;
  const stage = figure.querySelector('.drawing-stage');
  const points = [];
  let frame = 0;
  let running = false;
  let ready = false;
  let hasPlayed = false;
  let startTimer;
  let width, height, cx, cy, maxRadius;

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const smooth = (value) => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };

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
    const visibleWidth = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0));
    const visibleHeight = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0));
    return rect.width > 0 && rect.height > 0 && visibleWidth * visibleHeight / (rect.width * rect.height) >= .65;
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

  // The actual painting is revealed behind the advancing particles, rather
  // than replacing a lower-resolution approximation at the end.
  function drawPainting(front) {
    const inner = front - 65;
    const outer = front - 24;
    if (outer <= 0) return;
    context.drawImage(image, 0, 0, width, height);
    if (inner >= maxRadius) return;
    const mask = context.createRadialGradient(cx, cy, Math.max(0, inner), cx, cy, outer);
    mask.addColorStop(0, `rgba(0,0,0,${smooth(outer / 41)})`);
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalCompositeOperation = 'destination-in';
    context.fillStyle = mask;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over';
  }

  // A soft ivory highlight travels through the ink, then returns once.
  function drawWave(radius, strength, waveWidth) {
    if (strength <= 0 || radius + waveWidth <= 0 || radius - waveWidth > maxRadius) return;
    const inner = Math.max(0, radius - waveWidth);
    const outer = Math.max(inner + 1, radius + waveWidth);
    const crest = clamp((radius - inner) / (outer - inner));
    const sheen = context.createRadialGradient(cx, cy, inner, cx, cy, outer);
    sheen.addColorStop(0, 'rgba(255,249,230,0)');
    sheen.addColorStop(crest, `rgba(255,249,230,${strength})`);
    sheen.addColorStop(1, 'rgba(255,249,230,0)');
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = sheen;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over';
  }

  function drawSeed(elapsed, fade = 1) {
    if (fade <= 0) return;
    const pulse = .5 - .5 * Math.cos(elapsed / 360 * Math.PI * 2);
    context.globalAlpha = fade;
    context.fillStyle = 'rgb(112, 78, 53)';
    context.beginPath();
    context.arc(cx, cy, 2.2 + 2.2 * pulse, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function play() {
    if (!ready || running || reduceMotion.matches || document.hidden || !isVisible()) return;
    clearTimeout(startTimer);
    hasPlayed = true;
    running = true;
    figure.dataset.animationState = 'playing';
    image.style.opacity = '0';
    context.clearRect(0, 0, width, height);
    canvas.hidden = false;
    figure.classList.add('is-drawing');
    let start;
    const pulseDuration = 360;
    const spreadDuration = 1650;
    const returnDuration = 1050;
    const endRadius = maxRadius + 82;
    const total = pulseDuration + spreadDuration + returnDuration;
    const draw = (now) => {
      if (start === undefined) start = now;
      const elapsed = Math.min(total, now - start);
      context.clearRect(0, 0, width, height);

      if (elapsed < pulseDuration) {
        drawSeed(elapsed);
      } else if (elapsed < pulseDuration + spreadDuration) {
        const progress = (elapsed - pulseDuration) / spreadDuration;
        const front = endRadius * (0.25 * smooth(progress) + 0.75 * progress);
        drawPainting(front);
        drawWave(front - 72, .57, 32);

        // Each dot appears in its final location. Small variations in its
        // activation distance soften the edge without losing radial order.
        for (const dot of points) {
          const age = front - dot.distance;
          if (age <= 0 || age > 82) continue;
          const birth = smooth(age / 16);
          const settle = 1 - smooth((age - 34) / 48);
          const crest = Math.exp(-Math.pow((age - 19) / 13, 2));
          context.globalAlpha = dot.opacity * birth * settle;
          context.fillStyle = dot.color;
          context.beginPath();
          context.arc(dot.x, dot.y, dot.radius * (.45 + .55 * birth + .38 * crest), 0, Math.PI * 2);
          context.fill();
        }
        context.globalAlpha = 1;
        drawSeed(elapsed, 1 - smooth(front / 64));
      } else {
        const progress = clamp((elapsed - pulseDuration - spreadDuration) / returnDuration);
        context.drawImage(image, 0, 0, width, height);
        const radius = (maxRadius + 40) * (1 - progress);
        drawWave(radius, .46 * (1 - smooth((progress - .78) / .22)), 34);
      }

      if (elapsed < total) frame = requestAnimationFrame(draw);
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

      // Draw the fully decoded original at its native resolution while
      // keeping the point sample grid small enough for mobile devices.
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      width = 900;
      height = Math.round(width * image.naturalHeight / image.naturalWidth);
      cx = width / 2;
      cy = height / 2;
      maxRadius = Math.hypot(cx, cy);
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

      const sample = document.createElement('canvas');
      sample.width = width;
      sample.height = height;
      const sampleContext = sample.getContext('2d', { willReadFrequently: true });
      if (!sampleContext) {
        revealStaticImage();
        return;
      }
      sampleContext.drawImage(image, 0, 0, width, height);
      const data = sampleContext.getImageData(0, 0, width, height).data;
      for (let y = 0; y < height; y += 4) {
        for (let x = 0; x < width; x += 4) {
          const i = (y * width + x) * 4;
          const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
          if (brightness > 242 || data[i + 3] < 100) continue;
          const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          const noise = seed - Math.floor(seed);
          const distance = Math.hypot(x - cx, y - cy);
          points.push({
            x, y,
            distance: Math.max(0, distance + (noise - .5) * 16),
            radius: .65 + (255 - brightness) / 180,
            opacity: .55 + (255 - brightness) / 580,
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
