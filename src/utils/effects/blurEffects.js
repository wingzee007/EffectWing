
import { clamp, createCanvas } from "./helpers";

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
    throw new Error("Invalid source canvas for blur effect.");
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
    throw new Error("Could not create blur canvas context.");
  }

  return ctx;
};

const createResultCanvas = (source) => {
  const result = createCanvas(
    source.width,
    source.height
  );

  return {
    canvas: result,
    context: getContext(result)
  };
};

// ============================================
// 1. GAUSSIAN BLUR
// ============================================

export const applyGaussianBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const radius = getNumber(
    settings.radius,
    5,
    0,
    50
  );

  if (radius === 0) {
    return source;
  }

  const { canvas, context } = createResultCanvas(source);

  context.filter = `blur(${radius}px)`;
  context.drawImage(source, 0, 0);

  return canvas;
};

// ============================================
// 2. MOTION BLUR
// ============================================

export const applyMotionBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const distance = getNumber(
    settings.distance,
    20,
    0,
    100
  );

  const angleDegrees = getNumber(
    settings.angle,
    0,
    -3600,
    3600
  );

  if (distance === 0) {
    return source;
  }

  const angle = angleDegrees * Math.PI / 180;

  const directionX = Math.cos(angle) * distance;
  const directionY = Math.sin(angle) * distance;

  const steps = Math.min(
    24,
    Math.max(2, Math.ceil(distance / 4))
  );

  const sampleCount = steps + 1;
  const sampleAlpha = 1 / sampleCount;

  const { canvas, context } = createResultCanvas(source);

  context.globalAlpha = sampleAlpha;

  // Precompute sample offsets to avoid repeated calculations.
  for (let i = 0; i <= steps; i++) {
    const progress = i / steps - 0.5;

    const dx = directionX * progress;
    const dy = directionY * progress;

    context.setTransform(
      1,
      0,
      0,
      1,
      dx,
      dy
    );

    context.drawImage(source, 0, 0);
  }

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;

  return canvas;
};

// ============================================
// 3. RADIAL BLUR
// ============================================

export const applyRadialBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const amount =
    getNumber(settings.amount, 30, 0, 100) / 100;

  const centerX =
    width *
    getNumber(settings.centerX, 50, 0, 100) / 100;

  const centerY =
    height *
    getNumber(settings.centerY, 50, 0, 100) / 100;

  if (amount === 0) {
    return source;
  }

  const { canvas, context } = createResultCanvas(source);

  const steps = 40;
  const maxAngle = amount * 0.35;
  const sampleAlpha = 1 / (steps + 1);

  context.globalAlpha = sampleAlpha;

  // Rotate around the selected center using a direct matrix.
  for (let i = 0; i <= steps; i++) {
    const progress = i / steps;
    const angle = maxAngle * (progress - 0.5);

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Rotation around (centerX, centerY).
    const translateX =
      centerX - centerX * cos + centerY * sin;

    const translateY =
      centerY - centerX * sin - centerY * cos;

    context.setTransform(
      cos,
      sin,
      -sin,
      cos,
      translateX,
      translateY
    );

    context.drawImage(source, 0, 0);
  }

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;

  return canvas;
};

// ============================================
// 4. LENS BLUR
// ============================================

export const applyLensBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const radius = getNumber(
    settings.radius,
    10,
    0,
    50
  );

  const brightness = getNumber(
    settings.brightness,
    0,
    -100,
    100
  );

  if (radius === 0 && brightness === 0) {
    return source;
  }

  const { canvas, context } = createResultCanvas(source);

  // Apply blur.
  if (radius > 0) {
    context.filter = `blur(${radius}px)`;
  }

  context.drawImage(source, 0, 0);

  // Apply brightness overlay without affecting
  // transparent areas.
  if (brightness !== 0) {
    context.globalCompositeOperation = "source-atop";

    context.globalAlpha = Math.abs(brightness) / 100;

    context.fillStyle = brightness > 0
      ? "#ffffff"
      : "#000000";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
  }

  return canvas;
};

// ============================================
// 5. ZOOM BLUR
// ============================================

export const applyZoomBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const amount =
    getNumber(settings.amount, 30, 0, 100) / 100;

  const centerX =
    width *
    getNumber(settings.centerX, 50, 0, 100) / 100;

  const centerY =
    height *
    getNumber(settings.centerY, 50, 0, 100) / 100;

  if (amount === 0) {
    return source;
  }

  const { canvas, context } = createResultCanvas(source);

  const steps = 24;
  const sampleAlpha = 1 / (steps + 1);
  const scaleAmount = amount * 0.25;

  context.globalAlpha = sampleAlpha;

  // Progressive scaling around the selected center.
  for (let i = 0; i <= steps; i++) {
    const progress = i / steps;

    const scale = 1 + scaleAmount * progress;

    // Scaling around (centerX, centerY).
    const translateX = centerX * (1 - scale);
    const translateY = centerY * (1 - scale);

    context.setTransform(
      scale,
      0,
      0,
      scale,
      translateX,
      translateY
    );

    context.drawImage(source, 0, 0);
  }

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;

  return canvas;
};
