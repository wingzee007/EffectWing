
import { clamp, createCanvas } from "./helpers";

// ============================================
// SHARED HELPERS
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
    throw new Error("Invalid source canvas for edge effect.");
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
  const ctx = canvas.getContext("2d", {
    willReadFrequently: true
  });

  if (!ctx) {
    throw new Error("Could not create edge effect canvas context.");
  }

  return ctx;
};


// Convert a pixel from the image buffer to grayscale
const getGray = (pixels, width, height, x, y) => {
  x = clamp(Math.round(x), 0, width - 1);
  y = clamp(Math.round(y), 0, height - 1);

  const i = (y * width + x) * 4;

  return (
    pixels[i] * 0.299 +
    pixels[i + 1] * 0.587 +
    pixels[i + 2] * 0.114
  );
};

// Precompute grayscale values for Oil Paint
const createGrayBuffer = (pixels, width, height) => {
  const gray = new Float32Array(width * height);

  for (let i = 0; i < gray.length; i++) {
    const p = i * 4;

    gray[i] =
      pixels[p] * 0.299 +
      pixels[p + 1] * 0.587 +
      pixels[p + 2] * 0.114;
  }

  return gray;
};




// Safely read source pixels
const getSourcePixels = (source) => {
  validateSource(source);

  try {
    const canvas = createCanvas(
      source.width,
      source.height
    );

    const ctx = getContext(canvas);

    ctx.drawImage(source, 0, 0);

    const imageData = ctx.getImageData(
      0,
      0,
      source.width,
      source.height
    );

    return {
      canvas,
      ctx,
      imageData
    };
} catch {
  return null;
}
};

// Get a safe RGB color from a hex value
const getSafeColor = (value) => {
  if (typeof value !== "string") {
    return [255, 255, 255];
  }

  let hex = value.trim().replace("#", "");

  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex
      .split("")
      .map((character) => character + character)
      .join("");
  }

  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return [255, 255, 255];
  }

  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16)
  ];
};

// ============================================
// 1. EDGE DETECT
// ============================================

export const applyEdgeDetect = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const strength =
    getNumber(settings.strength, 50, 0, 100) / 100;

  const threshold = getNumber(
    settings.threshold,
    30,
    0,
    255
  );

  if (strength === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gx =
        -getGray(original, width, height, x - 1, y - 1) +
        getGray(original, width, height, x + 1, y - 1) -
        2 * getGray(original, width, height, x - 1, y) +
        2 * getGray(original, width, height, x + 1, y) -
        getGray(original, width, height, x - 1, y + 1) +
        getGray(original, width, height, x + 1, y + 1);

      const gy =
        -getGray(original, width, height, x - 1, y - 1) -
        2 * getGray(original, width, height, x, y - 1) -
        getGray(original, width, height, x + 1, y - 1) +
        getGray(original, width, height, x - 1, y + 1) +
        2 * getGray(original, width, height, x, y + 1) +
        getGray(original, width, height, x + 1, y + 1);

      let edge = Math.sqrt(gx * gx + gy * gy);

      if (edge < threshold) {
        edge = 0;
      }

      const i = (y * width + x) * 4;
      const value = clamp(edge) * strength;

      pixels[i] = value;
      pixels[i + 1] = value;
      pixels[i + 2] = value;

      // Preserve original alpha
      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 2. FIND EDGES
// ============================================

export const applyFindEdges = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const amount =
    getNumber(settings.amount, 100, 0, 100) / 100;

  const invert = settings.invert === true;

  if (amount === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
      const gx =
        -getGray(original, width, height, x - 1, y - 1) +
        getGray(original, width, height, x + 1, y - 1) -
        2 * getGray(original, width, height, x - 1, y) +
        2 * getGray(original, width, height, x + 1, y) -
        getGray(original, width, height, x - 1, y + 1) +
        getGray(original, width, height, x + 1, y + 1);

      const gy =
        -getGray(original, width, height, x - 1, y - 1) -
        2 * getGray(original, width, height, x, y - 1) -
        getGray(original, width, height, x + 1, y - 1) +
        getGray(original, width, height, x - 1, y + 1) +
        2 * getGray(original, width, height, x, y + 1) +
        getGray(original, width, height, x + 1, y + 1);

      const edge = clamp(
        Math.sqrt(gx * gx + gy * gy)
      );

      const value = invert ? 255 - edge : edge;

      const i = (y * width + x) * 4;

      pixels[i] =
        original[i] * (1 - amount) + value * amount;

      pixels[i + 1] =
        original[i + 1] * (1 - amount) + value * amount;

      pixels[i + 2] =
        original[i + 2] * (1 - amount) + value * amount;

      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 3. EMBOSS
// ============================================

export const applyEmboss = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const strength =
    getNumber(settings.strength, 50, 0, 100) / 100;

  const angleDegrees = getNumber(
    settings.angle,
    135,
    -3600,
    3600
  );

  const depth = getNumber(
    settings.depth,
    2,
    1,
    10
  );

  if (strength === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const angle = angleDegrees * Math.PI / 180;

  const offsetX = Math.round(Math.cos(angle));
  const offsetY = Math.round(Math.sin(angle));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const x1 = clamp(
        x - offsetX,
        0,
        width - 1
      );

      const y1 = clamp(
        y - offsetY,
        0,
        height - 1
      );

      const x2 = clamp(
        x + offsetX,
        0,
        width - 1
      );

      const y2 = clamp(
        y + offsetY,
        0,
        height - 1
      );

      const gray1 = getGray(
        original,
        width,
        height,
        x1,
        y1
      );

      const gray2 = getGray(
        original,
        width,
        height,
        x2,
        y2
      );

      const embossed = clamp(
        128 + (gray1 - gray2) * depth
      );

      const i = (y * width + x) * 4;

      pixels[i] =
        original[i] * (1 - strength) +
        embossed * strength;

      pixels[i + 1] =
        original[i + 1] * (1 - strength) +
        embossed * strength;

      pixels[i + 2] =
        original[i + 2] * (1 - strength) +
        embossed * strength;

      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 4. OUTLINE
// ============================================

export const applyOutline = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const thickness = getNumber(
    settings.thickness,
    3,
    1,
    20
  );

  const opacity =
    getNumber(settings.opacity, 100, 0, 100) / 100;

  if (opacity === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const [red, green, blue] = getSafeColor(
    settings.color ?? "#ffffff"
  );

  const radius = Math.max(
    1,
    Math.round(thickness)
  );

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const center = getGray(
        original,
        width,
        height,
        x,
        y
      );

      let maxDifference = 0;

      for (let dy = -radius; dy <= radius; dy += radius) {
        for (let dx = -radius; dx <= radius; dx += radius) {
          if (dx === 0 && dy === 0) {
            continue;
          }

          const nx = clamp(
            x + dx,
            0,
            width - 1
          );

          const ny = clamp(
            y + dy,
            0,
            height - 1
          );

          const neighbor = getGray(
            original,
            width,
            height,
            nx,
            ny
          );

          maxDifference = Math.max(
            maxDifference,
            Math.abs(center - neighbor)
          );
        }
      }

      const edgeAlpha =
        (maxDifference / 255) * opacity;

      const i = (y * width + x) * 4;

      pixels[i] =
        original[i] * (1 - edgeAlpha) +
        red * edgeAlpha;

      pixels[i + 1] =
        original[i + 1] * (1 - edgeAlpha) +
        green * edgeAlpha;

      pixels[i + 2] =
        original[i + 2] * (1 - edgeAlpha) +
        blue * edgeAlpha;

      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 5. SKETCH
// ============================================

export const applySketch = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const amount =
    getNumber(settings.amount, 100, 0, 100) / 100;

  const intensity =
    getNumber(settings.intensity, 50, 0, 100) / 100;

  if (amount === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;

      const center = getGray(
        original,
        width,
        height,
        x,
        y
      );

      const right = getGray(
        original,
        width,
        height,
        x + 1,
        y
      );

      const bottom = getGray(
        original,
        width,
        height,
        x,
        y + 1
      );

      const diagonal1 = getGray(
        original,
        width,
        height,
        x + 1,
        y + 1
      );

      const diagonal2 = getGray(
        original,
        width,
        height,
        x - 1,
        y + 1
      );

      const edge =
        Math.abs(center - right) +
        Math.abs(center - bottom) +
        Math.abs(center - diagonal1) * 0.5 +
        Math.abs(center - diagonal2) * 0.5;

      const edgeStrength = clamp(
        edge * (0.5 + intensity * 2),
        0,
        255
      );

      const sketchValue = clamp(
        255 - edgeStrength
      );

      pixels[i] =
        original[i] * (1 - amount) +
        sketchValue * amount;

      pixels[i + 1] =
        original[i + 1] * (1 - amount) +
        sketchValue * amount;

      pixels[i + 2] =
        original[i + 2] * (1 - amount) +
        sketchValue * amount;

      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 6. CARTOON
// ============================================

export const applyCartoon = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const strength =
    getNumber(settings.strength, 70, 0, 100) / 100;

  const detail = getNumber(
    settings.detail,
    50,
    0,
    100
  );

  const colors = getNumber(
    settings.colors,
    8,
    2,
    32
  );

  if (strength === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const colorStep = 255 / (colors - 1);
  const edgeThreshold = 180 - detail * 1.4;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;

      const red =
        Math.round(original[i] / colorStep) * colorStep;

      const green =
        Math.round(original[i + 1] / colorStep) * colorStep;

      const blue =
        Math.round(original[i + 2] / colorStep) * colorStep;

      const gx =
        -getGray(original, width, height, x - 1, y - 1) +
        getGray(original, width, height, x + 1, y - 1) -
        2 * getGray(original, width, height, x - 1, y) +
        2 * getGray(original, width, height, x + 1, y) -
        getGray(original, width, height, x - 1, y + 1) +
        getGray(original, width, height, x + 1, y + 1);

      const gy =
        -getGray(original, width, height, x - 1, y - 1) -
        2 * getGray(original, width, height, x, y - 1) -
        getGray(original, width, height, x + 1, y - 1) +
        getGray(original, width, height, x - 1, y + 1) +
        2 * getGray(original, width, height, x, y + 1) +
        getGray(original, width, height, x + 1, y + 1);

      const edge = Math.sqrt(gx * gx + gy * gy);

      const edgeMask = clamp(
        (edge - edgeThreshold) / 120,
        0,
        1
      );

      const edgeFactor = 1 - edgeMask * 0.9;

      pixels[i] =
        original[i] * (1 - strength) +
        red * edgeFactor * strength;

      pixels[i + 1] =
        original[i + 1] * (1 - strength) +
        green * edgeFactor * strength;

      pixels[i + 2] =
        original[i + 2] * (1 - strength) +
        blue * edgeFactor * strength;

      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 7. HALFTONE
// ============================================

export const applyHalftone = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const amount =
    getNumber(settings.amount, 70, 0, 100) / 100;

  const dotSize = getNumber(
    settings.dotSize,
    6,
    2,
    20
  );

  const contrast =
    getNumber(settings.contrast, 100, 0, 200) / 100;

  if (amount === 0) {
    return source;
  }

  const result = getSourcePixels(source);

  if (!result) {
    return source;
  }

  const { ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const cellSize = dotSize;
  const maxRadius = cellSize * 0.5;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;

      const cellX =
        Math.floor(x / cellSize) * cellSize;

      const cellY =
        Math.floor(y / cellSize) * cellSize;

      const centerX = Math.min(
        cellX + cellSize / 2,
        width - 1
      );

      const centerY = Math.min(
        cellY + cellSize / 2,
        height - 1
      );

      const gray = getGray(
        original,
        width,
        height,
        centerX,
        centerY
      );

      const adjusted = clamp(
        128 + (gray - 128) * contrast
      );

      const radius =
        (1 - adjusted / 255) * maxRadius;

      const distance = Math.sqrt(
        (x - centerX) ** 2 +
        (y - centerY) ** 2
      );

      const dotValue =
        distance <= radius ? 0 : 255;

      pixels[i] =
        original[i] * (1 - amount) +
        dotValue * amount;

      pixels[i + 1] =
        original[i + 1] * (1 - amount) +
        dotValue * amount;

      pixels[i + 2] =
        original[i + 2] * (1 - amount) +
        dotValue * amount;

      pixels[i + 3] = original[i + 3];
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return result.canvas;
};

// ============================================
// 8. OIL PAINT
// ============================================


export const applyOilPaint = (source, effect) => {
  validateSource(source);

  const settings = getSettings(effect);

  const intensity =
    getNumber(settings.intensity, 50, 0, 100) / 100;

  const brushSize = getNumber(
    settings.brushSize,
    5,
    1,
    30
  );

  if (intensity === 0) {
    return source;
  }

  const width = source.width;
  const height = source.height;

  // Limit working resolution to reduce processing cost.
  const maxDimension = 720;
  const scale = Math.min(
    1,
    maxDimension / Math.max(width, height)
  );

  const workWidth = Math.max(1, Math.round(width * scale));
  const workHeight = Math.max(1, Math.round(height * scale));

  const workingCanvas = createCanvas(workWidth, workHeight);
  const workingCtx = workingCanvas.getContext("2d", {
    willReadFrequently: true
  });

  if (!workingCtx) {
    return source;
  }

  workingCtx.drawImage(
    source,
    0,
    0,
    workWidth,
    workHeight
  );

  let imageData;

  try {
    imageData = workingCtx.getImageData(
      0,
      0,
      workWidth,
      workHeight
    );
  } catch {
    return source;
  }

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const radius = Math.max(
    1,
    Math.round(brushSize / 2 * scale)
  );

  const levels = 8;

  const bins = new Uint32Array(levels);
  const redSums = new Float64Array(levels);
  const greenSums = new Float64Array(levels);
  const blueSums = new Float64Array(levels);

  // Precompute grayscale values.
  const gray = createGrayBuffer(
    original,
    workWidth,
    workHeight
  );

  for (let y = 0; y < workHeight; y++) {
    for (let x = 0; x < workWidth; x++) {
      bins.fill(0);
      redSums.fill(0);
      greenSums.fill(0);
      blueSums.fill(0);

      for (let dy = -radius; dy <= radius; dy++) {
        const ny = Math.max(
          0,
          Math.min(workHeight - 1, y + dy)
        );

        for (let dx = -radius; dx <= radius; dx++) {
          const nx = Math.max(
            0,
            Math.min(workWidth - 1, x + dx)
          );

          const ni = (ny * workWidth + nx) * 4;

          const bin = Math.min(
            levels - 1,
            Math.floor(gray[ny * workWidth + nx] / 256 * levels)
          );

          bins[bin]++;

          redSums[bin] += original[ni];
          greenSums[bin] += original[ni + 1];
          blueSums[bin] += original[ni + 2];
        }
      }

      let dominantBin = 0;

      for (let b = 1; b < levels; b++) {
        if (bins[b] > bins[dominantBin]) {
          dominantBin = b;
        }
      }

      const count = bins[dominantBin];

      if (count === 0) {
        continue;
      }

      const i = (y * workWidth + x) * 4;

      const paintRed = redSums[dominantBin] / count;
      const paintGreen = greenSums[dominantBin] / count;
      const paintBlue = blueSums[dominantBin] / count;

      pixels[i] =
        original[i] * (1 - intensity) +
        paintRed * intensity;

      pixels[i + 1] =
        original[i + 1] * (1 - intensity) +
        paintGreen * intensity;

      pixels[i + 2] =
        original[i + 2] * (1 - intensity) +
        paintBlue * intensity;

      pixels[i + 3] = original[i + 3];
    }
  }

  workingCtx.putImageData(imageData, 0, 0);

  // Return the effect at the original dimensions.
  if (scale === 1) {
    return workingCanvas;
  }

  const result = createCanvas(width, height);
  const resultCtx = result.getContext("2d");

  if (!resultCtx) {
    return source;
  }

  resultCtx.imageSmoothingEnabled = true;
  resultCtx.imageSmoothingQuality = "high";

  resultCtx.drawImage(
    workingCanvas,
    0,
    0,
    width,
    height
  );

  return result;
};

