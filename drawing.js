(() => {
  'use strict';
  const image = document.getElementById('rome-drawing');
  const canvas = document.getElementById('rome-particles');
  const figure = document.getElementById('rome');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!image || !figure) return;
  const context = canvas ? canvas.getContext('2d') : null;
  const stage = figure.querySelector('.drawing-stage');
  let frame = 0;
  let running = false;
  let ready = false;
  let hasPlayed = false;
  let startTimer;
  let width, height, cx, cy;
  let mask, maskContext, maskPixels, arrival;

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

  // An ordered, mirrored fan of perspective lines and gently arched bays
  // evokes the architecture of the street rather than an organic vine.
  function buildArrivalField(w, h) {
    const branch = new Float32Array(w * h).fill(Infinity);
    const infill = new Float32Array(w * h).fill(Infinity);
    const mx = (w - 1) / 2;
    const my = (h - 1) / 2;
    const scale = w / 450;

    function plant(x, y, time) {
      const px = Math.round(x);
      const py = Math.round(y);
      if (px < 0 || px >= w || py < 0 || py >= h) return;
      const i = py * w + px;
      branch[i] = Math.min(branch[i], time);
      // The spaces between branches develop later, rather than following
      // the leading edge of a circular wipe.
      infill[i] = Math.min(infill[i], .32 + time * .46);
    }

    function trace(curve, start, duration, samples) {
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const p = curve(t);
        plant(p.x, p.y, start + duration * t);
      }
    }

    function cubic(a, b, c, d) {
      return (t) => {
        const u = 1 - t;
        return {
          x: u*u*u*a.x + 3*u*u*t*b.x + 3*u*t*t*c.x + t*t*t*d.x,
          y: u*u*u*a.y + 3*u*u*t*b.y + 3*u*t*t*c.y + t*t*t*d.y,
        };
      };
    }

    const root = { x: mx, y: my };
    plant(mx, my, 0);

    // All the lines share the same vanishing point. In each half of the
    // drawing they open along the cornice, horizon and pavement, following
    // the composition of a street in perspective.
    for (const side of [-1, 1]) {
      const point = (x, y) => ({
        x: mx + side * x * mx,
        y: my + y * my,
      });

      const spine = cubic(root, point(.26, 0), point(.68, 0), point(1.05, 0));
      const upper = cubic(root, point(.22, -.14), point(.60, -.78), point(1.06, -.99));
      const lower = cubic(root, point(.24, .12), point(.66, .64), point(1.06, .94));
      trace(spine, 0, .46, 500);
      trace(upper, .02, .50, 500);
      trace(lower, .02, .50, 500);

      // Three ordered architectural bays on each side. Their spacing
      // increases towards the foreground, as in a row of arcades.
      for (const t of [.29, .51, .76]) {
        const origin = spine(t);
        const outerT = Math.min(1, t + .13);
        const top = upper(outerT);
        const bottom = lower(outerT);
        for (const end of [top, bottom]) {
          const dx = end.x - origin.x;
          const dy = end.y - origin.y;
          const arch = cubic(
            origin,
            { x: origin.x + dx * .72, y: origin.y + dy * .04 },
            { x: end.x - dx * .10, y: end.y - dy * .56 },
            end,
          );
          trace(arch, .46 * t + .025, .14, 220);
        }
      }
    }

    // Let the street itself develop from the vanishing point after
    // the facades begin emerging, without another visible branch.
    for (let y = Math.round(my); y < h; y++) {
      const t = (y - my) / Math.max(1, my);
      const x = Math.round(mx + .025 * w * t);
      const i = y * w + x;
      infill[i] = Math.min(infill[i], .44 + .35 * t);
    }

    // Propagate from the architectural paths with an eight-neighbour
    // distance transform. The first traces stay fine; a lower, delayed
    // cost develops the rest of the picture.
    function propagate(field, cost) {
      const diagonal = cost * Math.SQRT2;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          let v = field[i];
          if (x > 0) v = Math.min(v, field[i - 1] + cost);
          if (y > 0) {
            v = Math.min(v, field[i - w] + cost);
            if (x > 0) v = Math.min(v, field[i - w - 1] + diagonal);
            if (x < w - 1) v = Math.min(v, field[i - w + 1] + diagonal);
          }
          field[i] = v;
        }
      }
      for (let y = h - 1; y >= 0; y--) {
        for (let x = w - 1; x >= 0; x--) {
          const i = y * w + x;
          let v = field[i];
          if (x < w - 1) v = Math.min(v, field[i + 1] + cost);
          if (y < h - 1) {
            v = Math.min(v, field[i + w] + cost);
            if (x > 0) v = Math.min(v, field[i + w - 1] + diagonal);
            if (x < w - 1) v = Math.min(v, field[i + w + 1] + diagonal);
          }
          field[i] = v;
        }
      }
    }

    propagate(branch, .045 / scale);
    propagate(infill, .0080 / scale);
    let last = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        // A tiny grain softens the mask edge, matching the stippled image.
        const hsh = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
        const grain = ((Math.imul(hsh ^ (hsh >>> 13), 1274126177) >>> 0) / 4294967296 - .5) * .022;
        branch[i] = Math.max(0, Math.min(branch[i], infill[i]) + grain);
        last = Math.max(last, branch[i]);
      }
    }
    for (let i = 0; i < branch.length; i++) branch[i] = last > 0 ? .925 * branch[i] / last : 0;
    return branch;
  }

  function drawPainting(progress) {
    const data = maskPixels.data;
    const feather = .065;
    for (let i = 0; i < arrival.length; i++) {
      data[i * 4 + 3] = Math.round(255 * smooth((progress - arrival[i]) / feather));
    }
    maskContext.putImageData(maskPixels, 0, 0);
    context.drawImage(image, 0, 0, width, height);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0, width, height);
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
    const growthDuration = 1580;
    const total = pulseDuration + growthDuration;
    const draw = (now) => {
      if (start === undefined) start = now;
      const elapsed = Math.min(total, now - start);
      context.clearRect(0, 0, width, height);

      if (elapsed < pulseDuration) {
        drawSeed(elapsed);
      } else {
        const progress = (elapsed - pulseDuration) / growthDuration;
        drawPainting(progress);
        drawSeed(elapsed, 1 - smooth(progress / .10));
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

      // Build the reveal only once the original image has decoded. The
      // lightweight mask reveals native-resolution image pixels directly.
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      width = 900;
      height = Math.round(width * image.naturalHeight / image.naturalWidth);
      cx = width / 2;
      cy = height / 2;
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      mask = document.createElement('canvas');
      mask.width = 450;
      mask.height = Math.round(mask.width * image.naturalHeight / image.naturalWidth);
      maskContext = mask.getContext('2d');
      if (!maskContext) {
        revealStaticImage();
        return;
      }
      maskPixels = maskContext.createImageData(mask.width, mask.height);
      arrival = buildArrivalField(mask.width, mask.height);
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
