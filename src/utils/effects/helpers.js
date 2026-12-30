
const DEFAULT_WHITE = [255, 255, 255];
const DEFAULT_BLACK = [0, 0, 0];

// ============================================
// NUMERIC HELPERS
// ============================================

export const clamp = (value, min = 0, max = 255) => {
  // Avoid Number() conversion for the common numeric case.
  const number =
    typeof value === "number"
      ? value
      : Number(value);

  if (Number.isNaN(number)) {
    return min;
  }

  return number < min
    ? min
    : number > max
      ? max
      : number;
};

// ============================================
// RGB / HSL CONVERSION
// ============================================

export const getHSL = (r, g, b) => {
  r = clamp(r) / 255;
  g = clamp(g) / 255;
  b = clamp(b) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);

  let h = 0;
  let s = 0;

  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;

    s = l > 0.5
      ? d / (2 - max - min)
      : d / (max + min);

    if (max === r) {
      h = (g - b) / d + (g < b ? 6 : 0);
    } else if (max === g) {
      h = (b - r) / d + 2;
    } else {
      h = (r - g) / d + 4;
    }

    h /= 6;
  }

  return [h, s, l];
};

export const hueToRGB = (p, q, t) => {
  t = ((t % 1) + 1) % 1;

  if (t < 1 / 6) {
    return p + (q - p) * 6 * t;
  }

  if (t < 1 / 2) {
    return q;
  }

  if (t < 2 / 3) {
    return p + (q - p) * (2 / 3 - t) * 6;
  }

  return p;
};

export const getRGB = (h, s, l) => {
  h = Number(h);

  if (!Number.isFinite(h)) {
    h = 0;
  }

  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);

  if (s === 0) {
    const value = l * 255;

    return [value, value, value];
  }

  const q = l < 0.5
    ? l * (1 + s)
    : l + s - l * s;

  const p = 2 * l - q;

  return [
    hueToRGB(p, q, h + 1 / 3) * 255,
    hueToRGB(p, q, h) * 255,
    hueToRGB(p, q, h - 1 / 3) * 255
  ];
};

// ============================================
// HEX COLOR CONVERSION
// ============================================

export const hexToRGB = (hex) => {
  let value = String(hex || "#ffffff")
    .trim()
    .replace("#", "");

  if (value.length === 3) {
    const a = value.charCodeAt(0);
    const b = value.charCodeAt(1);
    const c = value.charCodeAt(2);

    const isHex = (code) =>
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 70) ||
      (code >= 97 && code <= 102);

    if (
      isHex(a) &&
      isHex(b) &&
      isHex(c)
    ) {
      value =
        value[0] + value[0] +
        value[1] + value[1] +
        value[2] + value[2];
    }
  }

  if (value.length !== 6) {
    return [...DEFAULT_WHITE];
  }

  for (let i = 0; i < 6; i++) {
    const code = value.charCodeAt(i);

    const valid =
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 70) ||
      (code >= 97 && code <= 102);

    if (!valid) {
      return [...DEFAULT_WHITE];
    }
  }

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16)
  ];
};

// ============================================
// COLOR INTERPOLATION
// ============================================

export const mixColors = (colorA, colorB, amount) => {
  if (
    !Array.isArray(colorA) ||
    !Array.isArray(colorB) ||
    colorA.length < 3 ||
    colorB.length < 3
  ) {
    return [...DEFAULT_BLACK];
  }

  amount = Number(amount);

  if (!Number.isFinite(amount)) {
    amount = 0;
  }

  const inverse = 1 - amount;

  return [
    colorA[0] * inverse + colorB[0] * amount,
    colorA[1] * inverse + colorB[1] * amount,
    colorA[2] * inverse + colorB[2] * amount
  ];
};

export const getGradientColor = (
  settings = {},
  key,
  fallback = "#ffffff"
) => {
  return hexToRGB(
    settings?.[key] || fallback
  );
};

// ============================================
// CANVAS HELPERS
// ============================================

const get2DContext = (canvas, errorMessage) => {
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error(errorMessage);
  }

  return ctx;
};

export const createCanvas = (width, height) => {
  width = Number(width);
  height = Number(height);

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new RangeError("Invalid canvas dimensions.");
  }

  width = Math.floor(width);
  height = Math.floor(height);

  if (width <= 0 || height <= 0) {
    throw new RangeError(
      "Canvas dimensions must be positive."
    );
  }

  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  if (
    canvas.width !== width ||
    canvas.height !== height
  ) {
    throw new Error(
      "The browser could not create the requested canvas."
    );
  }

  return canvas;
};

// ============================================
// EFFECT COLOR
// ============================================

export const getEffectColor = (
  settings = {},
  fallback = "#000000"
) => {
  return settings?.color || fallback;
};

// ============================================
// TINTED SILHOUETTE
// ============================================

export const createTintedSilhouette = (source, color) => {
  if (
    !source ||
    !Number.isFinite(source.width) ||
    !Number.isFinite(source.height) ||
    source.width <= 0 ||
    source.height <= 0
  ) {
    throw new Error("Invalid silhouette source.");
  }

  const canvas = createCanvas(
    source.width,
    source.height
  );

  const ctx = get2DContext(
    canvas,
    "Could not create silhouette canvas context."
  );

  ctx.drawImage(source, 0, 0);

  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color || "#000000";

  ctx.fillRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  ctx.globalCompositeOperation = "source-over";

  return canvas;
};

// ============================================
// BLURRED CANVAS
// ============================================

export const createBlurredCanvas = (source, radius) => {
  if (
    !source ||
    !Number.isFinite(source.width) ||
    !Number.isFinite(source.height) ||
    source.width <= 0 ||
    source.height <= 0
  ) {
    throw new Error("Invalid blur source.");
  }

  radius = Number(radius);

  if (!Number.isFinite(radius)) {
    radius = 0;
  }

  radius = Math.max(0, radius);

  const canvas = createCanvas(
    source.width,
    source.height
  );

  const ctx = get2DContext(
    canvas,
    "Could not create blur canvas context."
  );

  ctx.save();

  ctx.filter = `blur(${radius}px)`;
  ctx.drawImage(source, 0, 0);

  ctx.restore();

  return canvas;
};
