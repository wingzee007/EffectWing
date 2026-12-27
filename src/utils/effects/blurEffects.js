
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
    throw new Error("Could not create blur canvas context.");
  }

  return ctx;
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

  const result = createCanvas(
    source.width,
    source.height
  );

  const ctx = getContext(result);

  ctx.save();

  try {
    ctx.filter = `blur(${radius}px)`;
    ctx.drawImage(source, 0, 0);
  } finally {
    ctx.restore();
  }

  return result;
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

  const result = createCanvas(
    source.width,
    source.height
  );

  const ctx = getContext(result);

const steps = Math.min(
  24,
  Math.max(2, Math.ceil(distance / 4))
);

  ctx.save();

  try {
    // Draw multiple samples along the motion direction
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps - 0.5;

      const dx = Math.cos(angle) * distance * progress;
      const dy = Math.sin(angle) * distance * progress;

      ctx.globalAlpha = 1 / (steps + 1);

      ctx.drawImage(source, dx, dy);
    }
  } finally {
    ctx.restore();
  }

  return result;
};

// ============================================
// 3. RADIAL BLUR
// ============================================

export const applyRadialBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const amount =
    getNumber(settings.amount, 30, 0, 100) / 100;

  const centerX =
    source.width *
    getNumber(settings.centerX, 50, 0, 100) / 100;

  const centerY =
    source.height *
    getNumber(settings.centerY, 50, 0, 100) / 100;

  if (amount === 0) {
    return source;
  }

  const result = createCanvas(
    source.width,
    source.height
  );

  const ctx = getContext(result);

  const steps = 40;
  const maxAngle = amount * 0.35;

  ctx.save();

  try {
    // Rotate samples in both directions around the selected center
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;

      const angle = maxAngle * (progress - 0.5);

      ctx.globalAlpha = 1 / (steps + 1);

      ctx.save();

      try {
        ctx.translate(centerX, centerY);
        ctx.rotate(angle);
        ctx.translate(-centerX, -centerY);

        ctx.drawImage(source, 0, 0);
      } finally {
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }

  return result;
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

  const result = createCanvas(
    source.width,
    source.height
  );

  const ctx = getContext(result);

  // Apply blur
  ctx.save();

  try {
    ctx.filter = radius > 0
      ? `blur(${radius}px)`
      : "none";

    ctx.drawImage(source, 0, 0);
  } finally {
    ctx.restore();
  }

  // Apply brightness overlay without affecting transparent areas
  if (brightness !== 0) {
    ctx.save();

    try {
      ctx.globalCompositeOperation = "source-atop";

      ctx.globalAlpha = Math.abs(brightness) / 100;

      ctx.fillStyle = brightness > 0
        ? "#ffffff"
        : "#000000";

      ctx.fillRect(
        0,
        0,
        result.width,
        result.height
      );
    } finally {
      ctx.restore();
    }
  }

  return result;
};

// ============================================
// 5. ZOOM BLUR
// ============================================

export const applyZoomBlur = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const amount =
    getNumber(settings.amount, 30, 0, 100) / 100;

  const centerX =
    source.width *
    getNumber(settings.centerX, 50, 0, 100) / 100;

  const centerY =
    source.height *
    getNumber(settings.centerY, 50, 0, 100) / 100;

  if (amount === 0) {
    return source;
  }

  const result = createCanvas(
    source.width,
    source.height
  );

  const ctx = getContext(result);

  const steps = 24;

  ctx.save();

  try {
    // Draw progressively scaled samples
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;

      const scale = 1 + amount * 0.25 * progress;

      ctx.globalAlpha = 1 / (steps + 1);

      ctx.save();

      try {
        ctx.translate(centerX, centerY);
        ctx.scale(scale, scale);
        ctx.translate(-centerX, -centerY);

        ctx.drawImage(source, 0, 0);
      } finally {
        ctx.restore();
      }
    }
  } finally {
    ctx.restore();
  }

  return result;
};
