
import {
  clamp,
  createCanvas,
  getEffectColor,
  createTintedSilhouette,
  createBlurredCanvas
} from "./helpers";

// ============================================
// SHARED VALIDATION HELPERS
// ============================================

const getSettings = (effect) => {
  const settings = effect?.settings;

  return settings &&
    typeof settings === "object" &&
    !Array.isArray(settings)
    ? settings
    : {};
};

const getNumber = (value, fallback, min, max) => {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return clamp(number, min, max);
};

const validateSource = (source) => {
  if (
    !source ||
    typeof source.getContext !== "function" ||
    !Number.isInteger(source.width) ||
    !Number.isInteger(source.height) ||
    source.width <= 0 ||
    source.height <= 0
  ) {
    throw new Error("Invalid source canvas for light effect.");
  }

  return source;
};

const get2DContext = (canvas, options) => {
  const ctx = canvas.getContext("2d", options);

  if (!ctx) {
    throw new Error("Could not create 2D canvas context.");
  }

  return ctx;
};

// ============================================
// GLOW
// ============================================

export const applyGlowEffect = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const intensity =
    getNumber(settings.intensity, 50, 0, 100) / 100;

  const opacity =
    getNumber(settings.opacity, 70, 0, 100) / 100;

  const radius = getNumber(settings.radius, 20, 0, 100);

  if (intensity === 0 || opacity === 0 || radius === 0) {
    return source;
  }

  const blurRadius = radius * 0.3;
  const padding = Math.ceil(blurRadius * 3);

  const glowColor =
    effect?.type === "dark-glow" ? "#000000" : "#ffffff";

  const padded = createCanvas(
    width + padding * 2,
    height + padding * 2
  );

  const paddedCtx = get2DContext(padded);

  paddedCtx.drawImage(source, padding, padding);

  const silhouette = createTintedSilhouette(
    padded,
    glowColor
  );

  const blurredGlow = createBlurredCanvas(
    silhouette,
    blurRadius
  );

  const result = createCanvas(width, height);
  const ctx = get2DContext(result);

  ctx.drawImage(source, 0, 0);

  ctx.save();

  try {
    ctx.globalAlpha = intensity * opacity;

    ctx.globalCompositeOperation =
      effect?.type === "dark-glow"
        ? "destination-over"
        : "screen";

    ctx.drawImage(
      blurredGlow,
      padding,
      padding,
      width,
      height,
      0,
      0,
      width,
      height
    );
  } finally {
    ctx.restore();
  }

  return result;
};

// ============================================
// SOFT GLOW
// ============================================

export const applySoftGlow = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const intensity =
    getNumber(settings.intensity, 50, 0, 100) / 100;

  const opacity =
    getNumber(settings.opacity, 70, 0, 100) / 100;

  const radius = getNumber(settings.radius, 25, 0, 100);

  if (intensity === 0 || opacity === 0 || radius === 0) {
    return source;
  }

  const width = source.width;
  const height = source.height;

  const blurRadius = radius * 0.3;
  const padding = Math.ceil(blurRadius * 3);

  const padded = createCanvas(
    width + padding * 2,
    height + padding * 2
  );

  const paddedCtx = get2DContext(padded);

  paddedCtx.drawImage(source, padding, padding);

  const blurred = createBlurredCanvas(
    padded,
    blurRadius
  );

  const result = createCanvas(width, height);
  const ctx = get2DContext(result);

  ctx.drawImage(source, 0, 0);

  ctx.save();

  try {
    ctx.globalAlpha = intensity * opacity;
    ctx.globalCompositeOperation = "screen";

    ctx.drawImage(
      blurred,
      padding,
      padding,
      width,
      height,
      0,
      0,
      width,
      height
    );
  } finally {
    ctx.restore();
  }

  return result;
};

// ============================================
// LONG SHADOW
// ============================================

export const applyLongShadow = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const distance = getNumber(
    settings.distance,
    40,
    0,
    200
  );

  const angleDegrees = getNumber(
    settings.angle,
    45,
    -3600,
    3600
  );

  const opacity =
    getNumber(settings.opacity, 60, 0, 100) / 100;

  const color = getEffectColor(settings, "#000000");

  if (distance === 0 || opacity === 0) {
    return source;
  }

  const angle = angleDegrees * Math.PI / 180;

  const dx = Math.cos(angle) * distance;
  const dy = Math.sin(angle) * distance;

  const shadow = createCanvas(width, height);
  const shadowCtx = get2DContext(shadow);

  const steps = Math.max(
    1,
    Math.min(40, Math.ceil(distance / 4))
  );

  // Repeated silhouettes create the long-shadow trail.
  for (let i = 1; i <= steps; i++) {
    const progress = i / steps;

    shadowCtx.drawImage(
      source,
      dx * progress,
      dy * progress
    );
  }

  shadowCtx.save();

  try {
    shadowCtx.globalCompositeOperation = "source-in";
    shadowCtx.fillStyle = color;
    shadowCtx.fillRect(0, 0, width, height);
  } finally {
    shadowCtx.restore();
  }

  const result = createCanvas(width, height);
  const ctx = get2DContext(result);

  ctx.save();

  try {
    ctx.globalAlpha = opacity;
    ctx.drawImage(shadow, 0, 0);
  } finally {
    ctx.restore();
  }

  ctx.drawImage(source, 0, 0);

  return result;
};

// ============================================
// RADIAL SHADOW
// ============================================

export const applyRadialShadow = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const intensity =
    getNumber(settings.intensity, 50, 0, 100) / 100;

  const radius = getNumber(
    settings.radius,
    50,
    0,
    99
  );

  const opacity =
    getNumber(settings.opacity, 60, 0, 100) / 100;

  const color = getEffectColor(settings, "#000000");

  if (intensity === 0 || opacity === 0) {
    return source;
  }

  const centerX = width / 2;
  const centerY = height / 2;

  const maxRadius = Math.max(width, height) * 0.75;
  const innerRadius = maxRadius * (radius / 100);

  const shadow = createCanvas(width, height);
  const shadowCtx = get2DContext(shadow);

  const gradient = shadowCtx.createRadialGradient(
    centerX,
    centerY,
    innerRadius,
    centerX,
    centerY,
    maxRadius
  );

  gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  gradient.addColorStop(1, color);

  shadowCtx.fillStyle = gradient;
  shadowCtx.fillRect(0, 0, width, height);

  shadowCtx.save();

  try {
    shadowCtx.globalCompositeOperation = "destination-in";
    shadowCtx.drawImage(source, 0, 0);
  } finally {
    shadowCtx.restore();
  }

  const result = createCanvas(width, height);
  const ctx = get2DContext(result);

  ctx.drawImage(source, 0, 0);

  ctx.save();

  try {
    ctx.globalAlpha = intensity * opacity;
    ctx.drawImage(shadow, 0, 0);
  } finally {
    ctx.restore();
  }

  return result;
};

// ============================================
// BUMP MAP
// ============================================

export const applyBumpMap = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const strength =
    getNumber(settings.strength, 50, 0, 100) / 100;

  const softness = getNumber(
    settings.softness,
    25,
    0,
    100
  );

  const depth =
    getNumber(settings.depth, 50, 0, 100) / 100;

  if (strength === 0 || depth === 0) {
    return source;
  }

  const sourceCtx = get2DContext(source, {
    willReadFrequently: true
  });

  const sourceData = sourceCtx.getImageData(
    0,
    0,
    width,
    height
  );

  const input = sourceData.data;
  const pixelCount = width * height;

  // ========================================
  // PRECOMPUTE LUMINANCE
  // ========================================

  // Previously, each pixel recalculated the luminance
  // of four neighboring pixels repeatedly.
  //
  // Now every source pixel's luminance is calculated
  // exactly once and reused during lighting.

  const luminance = new Float64Array(pixelCount);

  for (let i = 0, pixel = 0; i < input.length; i += 4, pixel++) {
    luminance[pixel] = (
      input[i] * 0.299 +
      input[i + 1] * 0.587 +
      input[i + 2] * 0.114
    ) / 255;
  }

  const outputCanvas = createCanvas(width, height);
  const outputCtx = get2DContext(outputCanvas);

  const outputData = outputCtx.createImageData(
    width,
    height
  );

  const output = outputData.data;

  const radius = Math.max(
    1,
    Math.round(1 + softness / 20)
  );

  // Precompute lighting constants.
  const lightX = -0.5;
  const lightY = -0.5;
  const lightZ = 1;

  const lightLength = Math.sqrt(
    lightX * lightX +
    lightY * lightY +
    lightZ * lightZ
  );

  const inverseLightLength = 1 / lightLength;
  const baseline = lightZ * inverseLightLength;

  const gradientScale = depth * 8;
  const lightingScale = strength * 1.5;

  const maxX = width - 1;
  const maxY = height - 1;

  // ========================================
  // OPTIMIZED LIGHTING PASS
  // ========================================

  for (let y = 0; y < height; y++) {
    const topY = Math.max(0, y - radius);
    const bottomY = Math.min(maxY, y + radius);

    const topRow = topY * width;
    const bottomRow = bottomY * width;

    const row = y * width;
    const outputRow = row * 4;

    for (let x = 0; x < width; x++) {
      const leftX = Math.max(0, x - radius);
      const rightX = Math.min(maxX, x + radius);

      const left = luminance[row + leftX];
      const right = luminance[row + rightX];

      const top = luminance[topRow + x];
      const bottom = luminance[bottomRow + x];

      const dx = (right - left) * gradientScale;
      const dy = (bottom - top) * gradientScale;

      let normalX = -dx;
      let normalY = -dy;
      let normalZ = 1;

      const normalLength = Math.sqrt(
        normalX * normalX +
        normalY * normalY +
        normalZ * normalZ
      );

      const inverseNormalLength = 1 / normalLength;

      normalX *= inverseNormalLength;
      normalY *= inverseNormalLength;
      normalZ *= inverseNormalLength;

      const diffuse = Math.max(
        0,
        (
          normalX * lightX +
          normalY * lightY +
          normalZ * lightZ
        ) * inverseLightLength
      );

      const lighting =
        1 + (diffuse - baseline) * lightingScale;

      const index = outputRow + x * 4;

      output[index] = clamp(input[index] * lighting);
      output[index + 1] = clamp(input[index + 1] * lighting);
      output[index + 2] = clamp(input[index + 2] * lighting);

      // Preserve original transparency.
      output[index + 3] = input[index + 3];
    }
  }

  outputCtx.putImageData(outputData, 0, 0);

  return outputCanvas;
};

// ============================================
// LIGHT RAYS
// ============================================

export const applyRays = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const intensity =
    getNumber(settings.intensity, 50, 0, 100) / 100;

  const length =
    getNumber(settings.length, 50, 0, 100) / 100;

  const angleDegrees = getNumber(
    settings.angle,
    0,
    -3600,
    3600
  );

  if (intensity === 0 || length === 0) {
    return source;
  }

  const angle = angleDegrees * Math.PI / 180;

  const outputCanvas = createCanvas(width, height);
  const ctx = get2DContext(outputCanvas);

  ctx.drawImage(source, 0, 0);

  const centerX = width / 2;
  const centerY = height / 2;

  const maxRadius = Math.sqrt(
    centerX * centerX +
    centerY * centerY
  ) * length;

  const rayCount = 28;
  const angleStep = Math.PI * 2 / rayCount;
  const spread = angleStep * 0.32;

  const innerAlpha = intensity * 0.65;
  const middleAlpha = intensity * 0.3;

  ctx.save();

  try {
    ctx.globalCompositeOperation = "screen";

    for (let i = 0; i < rayCount; i++) {
      const rayAngle = i * angleStep + angle;

      const startAngle = rayAngle - spread;
      const endAngle = rayAngle + spread;

      const rayCos = Math.cos(rayAngle);
      const raySin = Math.sin(rayAngle);

      const rayGradient = ctx.createLinearGradient(
        centerX,
        centerY,
        centerX + rayCos * maxRadius,
        centerY + raySin * maxRadius
      );

      rayGradient.addColorStop(
        0,
        `rgba(255, 255, 220, ${innerAlpha})`
      );

      rayGradient.addColorStop(
        0.6,
        `rgba(255, 245, 210, ${middleAlpha})`
      );

      rayGradient.addColorStop(
        1,
        "rgba(255, 255, 255, 0)"
      );

      ctx.beginPath();

      ctx.moveTo(centerX, centerY);

      ctx.lineTo(
        centerX + Math.cos(startAngle) * maxRadius,
        centerY + Math.sin(startAngle) * maxRadius
      );

      ctx.arc(
        centerX,
        centerY,
        maxRadius,
        startAngle,
        endAngle
      );

      ctx.closePath();

      ctx.fillStyle = rayGradient;
      ctx.fill();
    }
  } finally {
    ctx.restore();
  }

  // Keep rays inside the original image transparency.
  ctx.save();

  try {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(source, 0, 0);
  } finally {
    ctx.restore();
  }

  return outputCanvas;
};
