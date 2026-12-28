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

  // A mirrored vegetal frieze: rounded scrolls, tendrils and ivy leaves.
  // Only original image pixels are revealed by the ornamental field.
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
      infill[i] = Math.min(infill[i], .43 + time * .40);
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

    const root = { x: 0, y: 0 };

    // The local right half of the design is reflected into the left half.
    // This gives the scrollwork the balance of a classical carved frieze.
    function localTrace(curve, side, start, duration, samples) {
      trace((t) => {
        const p = curve(t);
        return { x: mx + side * p.x, y: my + p.y };
      }, start, duration, samples);
    }

    function offset(p, direction, length) {
      return {
        x: p.x + Math.cos(direction) * length,
        y: p.y + Math.sin(direction) * length,
      };
    }

    function heading(curve, t) {
      const a = curve(Math.max(0, t - .003));
      const b = curve(Math.min(1, t + .003));
      return Math.atan2(b.y - a.y, b.x - a.x);
    }

    // A continuous tapered volute, with the tangent matching its stem.
    function scroll(origin, direction, turn, radius, turns = 1.65) {
      const theta = direction - turn * Math.PI / 2;
      const center = offset(origin, theta + Math.PI, radius);
      return (t) => {
        const r = radius * (.065 + .935 * Math.pow(1 - t, 1.05));
        return offset(center, theta + turn * Math.PI * 2 * turns * t, r);
      };
    }

    // A small stylised, lobed ivy leaf, grown from its petiole to its tip.
    // The leaf is filled with the illustration itself, not a coloured decal.
    const leafOutline = [
      [0, 0], [.13, -.20], [.11, -.46], [.28, -.41],
      [.43, -.60], [.55, -.34], [.73, -.28], [1, 0],
      [.73, .28], [.55, .34], [.43, .60], [.28, .41],
      [.11, .46], [.13, .20],
    ];
    function insideLeaf(x, y) {
      let inside = false;
      for (let i = 0, j = leafOutline.length - 1; i < leafOutline.length; j = i++) {
        const [ax, ay] = leafOutline[i];
        const [bx, by] = leafOutline[j];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) {
          inside = !inside;
        }
      }
      return inside;
    }

    function growLeaf(origin, direction, length, side, start) {
      const stemLength = length * .35;
      const base = offset(origin, direction, stemLength);
      localTrace(cubic(
        origin,
        offset(origin, direction - .23, stemLength * .32),
        offset(base, direction + Math.PI, stemLength * .26),
        base,
      ), side, start, .045, 72);

      const cos = Math.cos(direction);
      const sin = Math.sin(direction);
      for (let x = 0; x <= length; x += .65 * scale) {
        for (let y = -length * .6; y <= length * .6; y += .65 * scale) {
          if (!insideLeaf(x / length, y / length)) continue;
          const px = base.x + x * cos - y * sin;
          const py = base.y + x * sin + y * cos;
          plant(mx + side * px, my + py, start + .045 + .09 * x / length + .018 * Math.abs(y / length));
        }
      }
    }

    plant(mx, my, 0);
    for (const side of [-1, 1]) {
      for (const vertical of [-1, 1]) {
        const stem = cubic(
          root,
          { x: .16 * mx, y: vertical * .07 * my },
          { x: .39 * mx, y: vertical * .96 * my },
          { x: .77 * mx, y: vertical * .58 * my },
        );
        const delay = vertical === 1 ? .018 : 0;
        localTrace(stem, side, delay, .39, 510);

        // A pair of rounded ivy leaves at each level, without sharp,
        // irregular offshoots. The outer leaf is a little larger.
        for (const [t, sign, size] of [
          [.20, vertical, 22],
          [.44, -vertical, 27],
          [.73, vertical, 30],
        ]) {
          growLeaf(stem(t), heading(stem, t) + sign * .95, size * scale, side, delay + .39 * t + .018);
        }

        // A generously coiled terminal volute, with more than one revolution.
        const end = stem(1);
        localTrace(scroll(end, heading(stem, 1), -vertical, 40 * scale, 1.72),
          side, delay + .39, .21, 480);

        // A second and third scroll alternate directions like the paired
        // volutes of classical foliage. Each curls in on itself.
        const inward = .55;
        localTrace(scroll(stem(inward), heading(stem, inward) - vertical * .56, -vertical, 29 * scale, 1.48),
          side, delay + .39 * inward + .018, .20, 350);

        const outward = .33;
        localTrace(scroll(stem(outward), heading(stem, outward) + vertical * .20, vertical, 23 * scale, 1.35),
          side, delay + .39 * outward + .018, .18, 290);
      }
    }

    // Propagate from the ornamental paths with an eight-neighbour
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

    propagate(branch, .078 / scale);
    propagate(infill, .0072 / scale);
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
    const feather = .06;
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
    const growthDuration = 1950;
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
