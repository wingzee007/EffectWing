
export const clamp = (value, min = 0, max = 255) => {
  const number = Number(value);

  if (Number.isNaN(number)) return min;

  return Math.min(max, Math.max(min, number));
};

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

    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;

      case g:
        h = (b - r) / d + 2;
        break;

      default:
        h = (r - g) / d + 4;
    }

    h /= 6;
  }

  return [h, s, l];
};

export const hueToRGB = (p, q, t) => {
  t = ((t % 1) + 1) % 1;

  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;

  return p;
};

export const getRGB = (h, s, l) => {
  h = Number(h);
  s = clamp(s, 0, 1);
  l = clamp(l, 0, 1);

  if (!Number.isFinite(h)) h = 0;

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

export const hexToRGB = (hex) => {
  let cleanHex = String(hex || "#ffffff").trim().replace("#", "");

  // Support shorthand hexadecimal colors
  if (/^[0-9a-fA-F]{3}$/.test(cleanHex)) {
    cleanHex = cleanHex
      .split("")
      .map((character) => character + character)
      .join("");
  }

  if (!/^[0-9a-fA-F]{6}$/.test(cleanHex)) {
    return [255, 255, 255];
  }

  return [
    parseInt(cleanHex.slice(0, 2), 16),
    parseInt(cleanHex.slice(2, 4), 16),
    parseInt(cleanHex.slice(4, 6), 16)
  ];
};

export const mixColors = (colorA, colorB, amount) => {
  if (
    !Array.isArray(colorA) ||
    !Array.isArray(colorB) ||
    colorA.length < 3 ||
    colorB.length < 3
  ) {
    return [0, 0, 0];
  }

  amount = Number(amount);

  if (!Number.isFinite(amount)) amount = 0;

  return [
    colorA[0] + (colorB[0] - colorA[0]) * amount,
    colorA[1] + (colorB[1] - colorA[1]) * amount,
    colorA[2] + (colorB[2] - colorA[2]) * amount
  ];
};

export const getGradientColor = (
  settings = {},
  key,
  fallback = "#ffffff"
) => {
  return hexToRGB(settings?.[key] || fallback);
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
    throw new RangeError("Canvas dimensions must be positive.");
  }

  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  if (
    canvas.width !== width ||
    canvas.height !== height
  ) {
    throw new Error("The browser could not create the requested canvas.");
  }

  return canvas;
};

export const getEffectColor = (
  settings = {},
  fallback = "#000000"
) => {
  return settings?.color || fallback;
};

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

  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create silhouette canvas context.");
  }

  ctx.drawImage(source, 0, 0);

  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color || "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.globalCompositeOperation = "source-over";

  return canvas;
};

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

  const canvas = createCanvas(source.width, source.height);
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create blur canvas context.");
  }

  ctx.save();

  ctx.filter = `blur(${radius}px)`;
  ctx.drawImage(source, 0, 0);

  ctx.restore();

  return canvas;
};
