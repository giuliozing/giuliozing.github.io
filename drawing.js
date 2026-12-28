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
  let width, height;
  let layers, base, baseContext, basePixels;
  let mask, maskContext, maskPixels, detail, detailContext;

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

  // A small separable blur gives us the broad pigments and the actual
  // architectural contours from the decoded pointillist illustration.
  function blur(source, w, h, radius, channels = 1) {
    const horizontal = new Float32Array(source.length);
    const out = new Float32Array(source.length);
    const span = 2 * radius + 1;
    for (let y = 0; y < h; y++) {
      for (let c = 0; c < channels; c++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) {
          sum += source[(y * w + Math.max(0, Math.min(w - 1, k))) * channels + c];
        }
        for (let x = 0; x < w; x++) {
          horizontal[(y * w + x) * channels + c] = sum / span;
          const enter = Math.min(w - 1, x + radius + 1);
          const leave = Math.max(0, x - radius);
          sum += source[(y * w + enter) * channels + c] - source[(y * w + leave) * channels + c];
        }
      }
    }
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < channels; c++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) {
          sum += horizontal[(Math.max(0, Math.min(h - 1, k)) * w + x) * channels + c];
        }
        for (let y = 0; y < h; y++) {
          out[(y * w + x) * channels + c] = sum / span;
          const enter = Math.min(h - 1, y + radius + 1);
          const leave = Math.max(0, y - radius);
          sum += horizontal[(enter * w + x) * channels + c] - horizontal[(leave * w + x) * channels + c];
        }
      }
    }
    return out;
  }

  function grainAt(x, y) {
    const hsh = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
    return (Math.imul(hsh ^ (hsh >>> 13), 1274126177) >>> 0) / 4294967296;
  }

  // The paths determine the order in which the sketch appears, not its
  // visible lines. All visible contours are calculated from the source image.
  // Guide coordinates follow the roofs, basilica, facades and kerbs of the
  // original 1536 x 1024 illustration.
  function sketchTiming(w, h) {
    const field = new Float32Array(w * h).fill(Infinity);
    function path(points, start, duration) {
      const converted = points.map(([x, y]) => [x * (w - 1) / 1536, y * (h - 1) / 1024]);
      const segments = converted.slice(1).map((p, i) => Math.hypot(p[0] - converted[i][0], p[1] - converted[i][1]));
      const length = segments.reduce((a, b) => a + b, 0) || 1;
      let travelled = 0;
      for (let i = 0; i < segments.length; i++) {
        const a = converted[i];
        const b = converted[i + 1];
        const steps = Math.max(1, Math.ceil(segments[i] * 2));
        for (let j = 0; j <= steps; j++) {
          const t = j / steps;
          const x = Math.round(a[0] + (b[0] - a[0]) * t);
          const y = Math.round(a[1] + (b[1] - a[1]) * t);
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const index = y * w + x;
          const time = start + duration * (travelled + segments[i] * t) / length;
          field[index] = Math.min(field[index], time);
        }
        travelled += segments[i];
      }
    }

    path([[925, 534], [894, 554], [871, 565], [876, 626], [924, 646], [976, 625], [976, 559], [925, 534]], 0, .079);
    path([[882, 602], [883, 479], [896, 507], [896, 588]], .023, .06);
    path([[964, 603], [964, 479], [976, 505], [976, 588]], .032, .055);
    path([[872, 551], [847, 517], [830, 475], [801, 443], [778, 413], [764, 389], [717, 365], [650, 290], [616, 279], [586, 184], [524, 140], [476, 142], [484, 111], [443, 68]], .014, .135);
    path([[978, 552], [1001, 510], [1018, 466], [1042, 413], [1066, 384], [1061, 336], [1092, 286], [1154, 239], [1127, 207], [1176, 91], [1230, 94], [1266, 45]], .025, .14);
    path([[892, 694], [808, 730], [654, 793], [440, 877], [253, 945]], .039, .135);
    path([[948, 694], [989, 755], [1036, 820], [1169, 949]], .049, .133);
    path([[869, 680], [751, 651], [610, 607], [387, 548], [87, 487]], .059, .143);
    path([[985, 678], [1021, 654], [1120, 623], [1246, 569], [1414, 511]], .067, .144);
    path([[301, 845], [303, 400], [329, 357], [366, 381]], .125, .087);
    path([[1237, 100], [1237, 615], [1375, 808]], .118, .094);

    // Advance a soft front away from each construction line, revealing
    // windows and other secondary contours only a moment after the structure.
    const cost = .0018 * 600 / w;
    const diagonal = cost * Math.SQRT2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let v = field[i];
        if (x) v = Math.min(v, field[i - 1] + cost);
        if (y) {
          v = Math.min(v, field[i - w] + cost);
          if (x) v = Math.min(v, field[i - w - 1] + diagonal);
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
          if (x) v = Math.min(v, field[i + w - 1] + diagonal);
          if (x < w - 1) v = Math.min(v, field[i + w + 1] + diagonal);
        }
        field[i] = Math.min(.29, v);
      }
    }
    return field;
  }

  function buildPaintingLayers(source, w, h) {
    const size = w * h;
    const rgb = new Float32Array(size * 3);
    const luma = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      const r = source[i * 4], g = source[i * 4 + 1], b = source[i * 4 + 2];
      rgb[i * 3] = r;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = b;
      luma[i] = .299 * r + .587 * g + .114 * b;
    }
    const fine = blur(luma, w, h, 1);
    const medium = blur(fine, w, h, 3);
    const broad = blur(medium, w, h, 4);
    const pigments = blur(blur(rgb, w, h, 4, 3), w, h, 3, 3);
    const pigmentGrain = blur(rgb, w, h, 1, 3);
    for (let i = 0; i < pigments.length; i++) pigments[i] = .76 * pigments[i] + .24 * pigmentGrain[i];
    const sketchAt = sketchTiming(w, h);
    const pencil = new Float32Array(size);
    const washAt = new Float32Array(size);
    const detailAt = new Float32Array(size);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const left = y * w + Math.max(0, x - 1);
        const right = y * w + Math.min(w - 1, x + 1);
        const up = Math.max(0, y - 1) * w + x;
        const down = Math.min(h - 1, y + 1) * w + x;
        const ridge = Math.max(0, medium[i] - fine[i]);
        const structure = Math.hypot(medium[right] - medium[left], medium[down] - medium[up]);
        const broadRidge = Math.max(0, broad[i] - medium[i]);
        const grain = grainAt(x, y);
        pencil[i] = clamp(
          .57 * smooth((ridge - 2.6) / 22) +
          .23 * smooth((structure - 2.1) / 15) +
          .10 * smooth((broadRidge - 3) / 22)
        ) * (.86 + .14 * grain);
        sketchAt[i] = Math.max(0, sketchAt[i] + (grain - .5) * .013);

        const r = pigments[i * 3], g = pigments[i * 3 + 1], b = pigments[i * 3 + 2];
        const xx = x / w, yy = y / h;
        const warmth = smooth((r - b - 3) / 38);
        const green = smooth((g - b - 7) / 23) * smooth((g - r + 18) / 27);
        const sky = smooth((b - r + 2) / 22) * (1 - smooth((yy - .46) / .20));
        const road = smooth((yy - .61) / .31) * (1 - smooth((Math.abs(xx - .58) - .13) / .29));
        const brush = clamp(.50 + .25 * Math.sin(x * .045 + y * .025) + .20 * Math.sin(y * .071 - x * .027));
        washAt[i] = .255 + .065 * (1 - warmth) + .07 * green + .065 * road -
          .055 * sky + .075 * brush + .038 * sketchAt[i] / .29;
        // The small value variation makes the final pigment texture appear
        // in place, rather than via a flat opacity transition.
        detailAt[i] = Math.min(.815, Math.max(.49, washAt[i] + .18) + .07 * brush + .105 * grain);
      }
    }
    return { pigments, pencil, sketchAt, washAt, detailAt };
  }

  function paintFrame(progress, layer, baseData, detailData) {
    const { pigments, pencil, sketchAt, washAt, detailAt } = layer;
    const pencilFade = 1 - smooth((progress - .43) / .34);
    for (let i = 0; i < pencil.length; i++) {
      const wash = smooth((progress - washAt[i]) / .19) * .81;
      const line = pencil[i] * smooth((progress - sketchAt[i]) / .080) * pencilFade;
      const k = i * 4;
      const p = i * 3;
      // Warm graphite/sepia on white paper; the wash sits under the sketch.
      baseData[k] = (255 - (255 - pigments[p]) * wash) * (1 - line) + 109 * line;
      baseData[k + 1] = (255 - (255 - pigments[p + 1]) * wash) * (1 - line) + 98 * line;
      baseData[k + 2] = (255 - (255 - pigments[p + 2]) * wash) * (1 - line) + 87 * line;
      baseData[k + 3] = 255;
      detailData[k + 3] = Math.round(255 * smooth((progress - detailAt[i]) / .17));
    }
  }

  function drawPainting(progress) {
    if (progress >= 1) {
      context.drawImage(image, 0, 0, width, height);
      return;
    }
    paintFrame(progress, layers, basePixels.data, maskPixels.data);
    baseContext.putImageData(basePixels, 0, 0);
    context.drawImage(base, 0, 0, width, height);
    if (progress < .49) return;
    maskContext.putImageData(maskPixels, 0, 0);
    detailContext.clearRect(0, 0, detail.width, detail.height);
    detailContext.drawImage(image, 0, 0, detail.width, detail.height);
    detailContext.globalCompositeOperation = 'destination-in';
    detailContext.drawImage(mask, 0, 0, detail.width, detail.height);
    detailContext.globalCompositeOperation = 'source-over';
    context.drawImage(detail, 0, 0, width, height);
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
    const total = 3400;
    const draw = (now) => {
      if (start === undefined) start = now;
      const elapsed = Math.min(total, now - start);
      context.clearRect(0, 0, width, height);
      drawPainting(elapsed / total);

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

      // Build all layers only after the full-resolution image has decoded.
      // The final layer uses the actual native-resolution image pixels.
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      width = 900;
      height = Math.round(width * image.naturalHeight / image.naturalWidth);
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      base = document.createElement('canvas');
      base.width = 600;
      base.height = Math.round(base.width * image.naturalHeight / image.naturalWidth);
      baseContext = base.getContext('2d', { willReadFrequently: true });
      mask = document.createElement('canvas');
      mask.width = base.width;
      mask.height = base.height;
      maskContext = mask.getContext('2d');
      detail = document.createElement('canvas');
      detail.width = canvas.width;
      detail.height = canvas.height;
      detailContext = detail.getContext('2d');
      if (!baseContext || !maskContext || !detailContext) {
        revealStaticImage();
        return;
      }
      baseContext.drawImage(image, 0, 0, base.width, base.height);
      const source = baseContext.getImageData(0, 0, base.width, base.height);
      layers = buildPaintingLayers(source.data, base.width, base.height);
      basePixels = baseContext.createImageData(base.width, base.height);
      maskPixels = maskContext.createImageData(mask.width, mask.height);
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
