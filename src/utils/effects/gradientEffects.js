
import {
  clamp,
  createCanvas,
  getGradientColor,
  mixColors
} from "./helpers";

// ============================================
// SHARED VALIDATION HELPERS
// ============================================

const validateSource = (source) => {
  if (
    !source ||
    typeof source.getContext !== "function" ||
    !Number.isInteger(source.width) ||
    !Number.isInteger(source.height) ||
    source.width <= 0 ||
    source.height <= 0
  ) {
    throw new Error("Invalid source canvas for gradient effect.");
  }

  return source;
};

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

const getContext = (canvas) => {
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create gradient canvas context.");
  }

  return ctx;
};

// Validate CSS colors and fall back safely
const getSafeColor = (ctx, value, fallback) => {
  ctx.fillStyle = fallback;

  if (typeof value !== "string" || !value.trim()) {
    return ctx.fillStyle;
  }

  ctx.fillStyle = value.trim();

  return ctx.fillStyle;
};

// Mask a gradient using the original image transparency
const maskGradientWithSource = (gradientCanvas, source) => {
  const ctx = getContext(gradientCanvas);

  ctx.save();

  try {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(source, 0, 0);
  } finally {
    ctx.restore();
  }

  return gradientCanvas;
};

// Composite a masked gradient over the original image
const compositeGradient = (source, gradientCanvas, opacity) => {
  if (opacity <= 0) {
    return source;
  }

  const result = createCanvas(source.width, source.height);
  const ctx = getContext(result);

  ctx.drawImage(source, 0, 0);

  ctx.save();

  try {
    ctx.globalAlpha = opacity;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(gradientCanvas, 0, 0);
  } finally {
    ctx.restore();
  }

  return result;
};

// ============================================
// FOUR COLOR GRADIENT
// ============================================


export const applyFourColorGradient = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const opacity =
    getNumber(settings.opacity, 100, 0, 100) / 100;

  if (opacity === 0) {
    return source;
  }

  const color1 = getGradientColor(
    settings,
    "color1",
    "#ff4d6d"
  );

  const color2 = getGradientColor(
    settings,
    "color2",
    "#ffbe0b"
  );

  const color3 = getGradientColor(
    settings,
    "color3",
    "#3a86ff"
  );

  const color4 = getGradientColor(
    settings,
    "color4",
    "#8338ec"
  );

  const gradientCanvas = createCanvas(width, height);

  const gradientCtx = gradientCanvas.getContext("2d", {
    willReadFrequently: true
  });

  if (!gradientCtx) {
    throw new Error("Could not create four-color gradient context.");
  }

  const imageData = gradientCtx.createImageData(width, height);
  const pixels = imageData.data;

  // Precalculate horizontal color transitions.
  const topColors = new Float32Array(width * 3);
  const bottomColors = new Float32Array(width * 3);

  for (let x = 0; x < width; x++) {
    const horizontal =
      width > 1 ? x / (width - 1) : 0;

    const top = mixColors(color1, color2, horizontal);
    const bottom = mixColors(color3, color4, horizontal);

    const index = x * 3;

    topColors[index] = top[0];
    topColors[index + 1] = top[1];
    topColors[index + 2] = top[2];

    bottomColors[index] = bottom[0];
    bottomColors[index + 1] = bottom[1];
    bottomColors[index + 2] = bottom[2];
  }

  // Blend the precomputed horizontal colors vertically.
  for (let y = 0; y < height; y++) {
    const vertical =
      height > 1 ? y / (height - 1) : 0;

    for (let x = 0; x < width; x++) {
      const colorIndex = x * 3;
      const pixelIndex = (y * width + x) * 4;

      pixels[pixelIndex] =
        clamp(
          topColors[colorIndex] +
          (bottomColors[colorIndex] - topColors[colorIndex]) * vertical
        );

      pixels[pixelIndex + 1] =
        clamp(
          topColors[colorIndex + 1] +
          (bottomColors[colorIndex + 1] - topColors[colorIndex + 1]) * vertical
        );

      pixels[pixelIndex + 2] =
        clamp(
          topColors[colorIndex + 2] +
          (bottomColors[colorIndex + 2] - topColors[colorIndex + 2]) * vertical
        );

      pixels[pixelIndex + 3] = 255;
    }
  }

  gradientCtx.putImageData(imageData, 0, 0);

  maskGradientWithSource(gradientCanvas, source);

  return compositeGradient(
    source,
    gradientCanvas,
    opacity
  );
};


// ============================================
// GRADIENT OVERLAY
// ============================================

export const applyGradientOverlay = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const opacity =
    getNumber(settings.opacity, 50, 0, 100) / 100;

  if (opacity === 0) {
    return source;
  }

  const angleDegrees = getNumber(
    settings.angle,
    45,
    -3600,
    3600
  );

  const angle = angleDegrees * Math.PI / 180;

  const centerX = width / 2;
  const centerY = height / 2;

  const length =
    Math.abs(width * Math.cos(angle)) +
    Math.abs(height * Math.sin(angle));

  const dx = Math.cos(angle) * length / 2;
  const dy = Math.sin(angle) * length / 2;

  const gradientCanvas = createCanvas(width, height);
  const gradientCtx = getContext(gradientCanvas);

  const color1 = getSafeColor(
    gradientCtx,
    settings.color1,
    "#39b86b"
  );

  const color2 = getSafeColor(
    gradientCtx,
    settings.color2,
    "#15251c"
  );

  const gradient = gradientCtx.createLinearGradient(
    centerX - dx,
    centerY - dy,
    centerX + dx,
    centerY + dy
  );

  gradient.addColorStop(0, color1);
  gradient.addColorStop(1, color2);

  gradientCtx.fillStyle = gradient;
  gradientCtx.fillRect(0, 0, width, height);

  maskGradientWithSource(gradientCanvas, source);

  return compositeGradient(
    source,
    gradientCanvas,
    opacity
  );
};

// ============================================
// LINEAR GRADIENT
// ============================================

export const applyLinearGradient = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const opacity =
    getNumber(settings.opacity, 50, 0, 100) / 100;

  if (opacity === 0) {
    return source;
  }

  const angleDegrees = getNumber(
    settings.angle,
    45,
    -3600,
    3600
  );

  const angle = angleDegrees * Math.PI / 180;

  const centerX = width / 2;
  const centerY = height / 2;

  const length =
    Math.abs(width * Math.cos(angle)) +
    Math.abs(height * Math.sin(angle));

  const dx = Math.cos(angle) * length / 2;
  const dy = Math.sin(angle) * length / 2;

  const gradientCanvas = createCanvas(width, height);
  const gradientCtx = getContext(gradientCanvas);

  const color1 = getSafeColor(
    gradientCtx,
    settings.color1,
    "#39b86b"
  );

  const color2 = getSafeColor(
    gradientCtx,
    settings.color2,
    "#15251c"
  );

  const gradient = gradientCtx.createLinearGradient(
    centerX - dx,
    centerY - dy,
    centerX + dx,
    centerY + dy
  );

  gradient.addColorStop(0, color1);
  gradient.addColorStop(1, color2);

  gradientCtx.fillStyle = gradient;
  gradientCtx.fillRect(0, 0, width, height);

  maskGradientWithSource(gradientCanvas, source);

  return compositeGradient(
    source,
    gradientCanvas,
    opacity
  );
};

// ============================================
// RADIAL GRADIENT
// ============================================

export const applyRadialGradient = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const opacity =
    getNumber(settings.opacity, 50, 0, 100) / 100;

  const scale =
    getNumber(settings.scale, 100, 0, 200) / 100;

  if (opacity === 0) {
    return source;
  }

  const centerX = width / 2;
  const centerY = height / 2;

  const maxRadius =
    Math.sqrt(width * width + height * height) / 2;

  const outerRadius = Math.max(
    1,
    maxRadius * scale
  );

  const gradientCanvas = createCanvas(width, height);
  const gradientCtx = getContext(gradientCanvas);

  const color1 = getSafeColor(
    gradientCtx,
    settings.color1,
    "#ffffff"
  );

  const color2 = getSafeColor(
    gradientCtx,
    settings.color2,
    "#000000"
  );

  const gradient = gradientCtx.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    outerRadius
  );

  gradient.addColorStop(0, color1);
  gradient.addColorStop(1, color2);

  gradientCtx.fillStyle = gradient;
  gradientCtx.fillRect(0, 0, width, height);

  maskGradientWithSource(gradientCanvas, source);

  return compositeGradient(
    source,
    gradientCanvas,
    opacity
  );
};
