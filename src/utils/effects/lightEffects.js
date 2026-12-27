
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
  if (
    !effect ||
    typeof effect !== "object" ||
    !effect.settings ||
    typeof effect.settings !== "object" ||
    Array.isArray(effect.settings)
  ) {
    return {};
  }

  return effect.settings;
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

  // Create padded canvas to avoid blur clipping
  const padded = createCanvas(
    width + padding * 2,
    height + padding * 2
  );

  const paddedCtx = get2DContext(padded);

  paddedCtx.drawImage(source, padding, padding);

  // Create tinted silhouette
  const silhouette = createTintedSilhouette(
    padded,
    glowColor
  );

  // Blur silhouette
  const blurredGlow = createBlurredCanvas(
    silhouette,
    blurRadius
  );

  // Composite glow with original image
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

  // Create padded source
  const padded = createCanvas(
    width + padding * 2,
    height + padding * 2
  );

  const paddedCtx = get2DContext(padded);

  paddedCtx.drawImage(source, padding, padding);

  // Blur padded source
  const blurred = createBlurredCanvas(
    padded,
    blurRadius
  );

  // Composite blur over original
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

  // Build repeated shadow silhouettes
  for (let i = 1; i <= steps; i++) {
    const progress = i / steps;

    shadowCtx.drawImage(
      source,
      dx * progress,
      dy * progress
    );
  }

  // Tint the shadow while preserving transparency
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

  // Original image stays above the shadow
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

  // Keep inner radius smaller than outer radius
  const radius = getNumber(settings.radius, 50, 0, 99);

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

  // Keep shadow inside the source image's alpha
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

  const getLuminance = (x, y) => {
    x = Math.max(0, Math.min(width - 1, x));
    y = Math.max(0, Math.min(height - 1, y));

    const i = (y * width + x) * 4;

    return (
      input[i] * 0.299 +
      input[i + 1] * 0.587 +
      input[i + 2] * 0.114
    ) / 255;
  };

  // Light direction
  const lightX = -0.5;
  const lightY = -0.5;
  const lightZ = 1;

  const lightLength = Math.sqrt(
    lightX * lightX +
    lightY * lightY +
    lightZ * lightZ
  );

  const baseline = lightZ / lightLength;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;

      // Estimate surface gradients
      const left = getLuminance(x - radius, y);
      const right = getLuminance(x + radius, y);

      const top = getLuminance(x, y - radius);
      const bottom = getLuminance(x, y + radius);

      const dx = (right - left) * depth * 8;
      const dy = (bottom - top) * depth * 8;

      let normalX = -dx;
      let normalY = -dy;
      let normalZ = 1;

      const normalLength = Math.sqrt(
        normalX * normalX +
        normalY * normalY +
        normalZ * normalZ
      );

      normalX /= normalLength;
      normalY /= normalLength;
      normalZ /= normalLength;

      // Calculate diffuse lighting
      const diffuse = Math.max(
        0,
        (
          normalX * lightX +
          normalY * lightY +
          normalZ * lightZ
        ) / lightLength
      );

      const lighting =
        1 + (diffuse - baseline) * strength * 1.5;

      output[i] = clamp(input[i] * lighting);
      output[i + 1] = clamp(input[i + 1] * lighting);
      output[i + 2] = clamp(input[i + 2] * lighting);

      // Preserve original transparency
      output[i + 3] = input[i + 3];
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
  const angleStep = (Math.PI * 2) / rayCount;

  ctx.save();

  try {
    ctx.globalCompositeOperation = "screen";

    for (let i = 0; i < rayCount; i++) {
      const rayAngle = i * angleStep + angle;

      const spread = angleStep * 0.32;

      const startAngle = rayAngle - spread;
      const endAngle = rayAngle + spread;

      const rayGradient = ctx.createLinearGradient(
        centerX,
        centerY,
        centerX + Math.cos(rayAngle) * maxRadius,
        centerY + Math.sin(rayAngle) * maxRadius
      );

      rayGradient.addColorStop(
        0,
        `rgba(255, 255, 220, ${intensity * 0.65})`
      );

      rayGradient.addColorStop(
        0.6,
        `rgba(255, 245, 210, ${intensity * 0.3})`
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

  // Keep rays inside the original image transparency
  ctx.save();

  try {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(source, 0, 0);
  } finally {
    ctx.restore();
  }

  return outputCanvas;
};
