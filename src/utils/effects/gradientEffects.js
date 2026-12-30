
import {
  clamp,
  createCanvas,
  getGradientColor,
  mixColors
} from "./helpers";

// ============================================
// CONFIGURATION
// ============================================

const FOUR_COLOR_MAX_DIMENSION = 640;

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

const getContext = (canvas) => {
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create gradient canvas context.");
  }

  return ctx;
};

const getSafeColor = (ctx, value, fallback) => {
  ctx.fillStyle = fallback;

  if (typeof value !== "string" || !value.trim()) {
    return ctx.fillStyle;
  }

  ctx.fillStyle = value.trim();

  return ctx.fillStyle;
};

const createGradientCanvas = (width, height) => {
  return createCanvas(width, height);
};

// ============================================
// SHARED GRADIENT COMPOSITING
// ============================================

// Draw the gradient only over the existing source pixels.
// This avoids a separate destination-in masking pass.
const compositeGradient = (source, gradientCanvas, opacity) => {
  if (opacity <= 0) {
    return source;
  }

  const result = createCanvas(
    source.width,
    source.height
  );

  const ctx = getContext(result);

  ctx.drawImage(source, 0, 0);

  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = opacity;

  ctx.drawImage(
    gradientCanvas,
    0,
    0,
    source.width,
    source.height
  );

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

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

  // Render the smooth gradient at a smaller resolution.
  // Canvas handles the final scaling.
  const scale = Math.min(
    1,
    FOUR_COLOR_MAX_DIMENSION / Math.max(width, height)
  );

  const gradientWidth = Math.max(
    1,
    Math.round(width * scale)
  );

  const gradientHeight = Math.max(
    1,
    Math.round(height * scale)
  );

  const gradientCanvas = createGradientCanvas(
    gradientWidth,
    gradientHeight
  );

  const gradientCtx = getContext(gradientCanvas);

  const imageData = gradientCtx.createImageData(
    gradientWidth,
    gradientHeight
  );

  const pixels = imageData.data;

  // Precompute horizontal colors.
  const top = new Float32Array(gradientWidth * 3);
  const bottom = new Float32Array(gradientWidth * 3);

  for (let x = 0; x < gradientWidth; x++) {
    const horizontal =
      gradientWidth > 1
        ? x / (gradientWidth - 1)
        : 0;

    const topColor = mixColors(
      color1,
      color2,
      horizontal
    );

    const bottomColor = mixColors(
      color3,
      color4,
      horizontal
    );

    const index = x * 3;

    top[index] = topColor[0];
    top[index + 1] = topColor[1];
    top[index + 2] = topColor[2];

    bottom[index] = bottomColor[0];
    bottom[index + 1] = bottomColor[1];
    bottom[index + 2] = bottomColor[2];
  }

  // Interpolate vertically.
  for (let y = 0; y < gradientHeight; y++) {
    const vertical =
      gradientHeight > 1
        ? y / (gradientHeight - 1)
        : 0;

    const inverse = 1 - vertical;

    let pixelIndex = y * gradientWidth * 4;

    for (let x = 0; x < gradientWidth; x++) {
      const colorIndex = x * 3;

      pixels[pixelIndex] = clamp(
        top[colorIndex] * inverse +
        bottom[colorIndex] * vertical
      );

      pixels[pixelIndex + 1] = clamp(
        top[colorIndex + 1] * inverse +
        bottom[colorIndex + 1] * vertical
      );

      pixels[pixelIndex + 2] = clamp(
        top[colorIndex + 2] * inverse +
        bottom[colorIndex + 2] * vertical
      );

      pixels[pixelIndex + 3] = 255;

      pixelIndex += 4;
    }
  }

  gradientCtx.putImageData(imageData, 0, 0);

  return compositeGradient(
    source,
    gradientCanvas,
    opacity
  );
};

// ============================================
// SHARED LINEAR GRADIENT RENDERER
// ============================================

const applyLinearGradientInternal = (
  source,
  settings,
  defaultOpacity
) => {
  const width = source.width;
  const height = source.height;

  const opacity =
    getNumber(
      settings.opacity,
      defaultOpacity,
      0,
      100
    ) / 100;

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

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const centerX = width / 2;
  const centerY = height / 2;

  const length =
    Math.abs(width * cos) +
    Math.abs(height * sin);

  const dx = cos * length / 2;
  const dy = sin * length / 2;

  const gradientCanvas = createGradientCanvas(
    width,
    height
  );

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

  return applyLinearGradientInternal(
    source,
    getSettings(effect),
    50
  );
};

// ============================================
// LINEAR GRADIENT
// ============================================

export const applyLinearGradient = (source, effect) => {
  validateSource(source);

  return applyLinearGradientInternal(
    source,
    getSettings(effect),
    50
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

  const gradientCanvas = createGradientCanvas(
    width,
    height
  );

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

  return compositeGradient(
    source,
    gradientCanvas,
    opacity
  );
};
