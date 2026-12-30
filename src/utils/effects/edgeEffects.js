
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
  const ctx = canvas.getContext("2d", {
    willReadFrequently: true
  });

  if (!ctx) {
    throw new Error("Could not create edge effect canvas context.");
  }

  return ctx;
};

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

const getSafeColor = (value) => {
  if (typeof value !== "string") {
    return [255, 255, 255];
  }

  let hex = value.trim();

  if (hex.startsWith("#")) {
    hex = hex.slice(1);
  }

  if (hex.length === 3) {
    hex =
      hex[0] + hex[0] +
      hex[1] + hex[1] +
      hex[2] + hex[2];
  }

  if (hex.length !== 6) {
    return [255, 255, 255];
  }

  for (let i = 0; i < 6; i++) {
    const code = hex.charCodeAt(i);

    const valid =
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 70) ||
      (code >= 97 && code <= 102);

    if (!valid) {
      return [255, 255, 255];
    }
  }

  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16)
  ];
};

// ============================================
// GRAYSCALE BUFFER
// ============================================

const createGrayBuffer = (pixels, width, height) => {
  const gray = new Float32Array(width * height);

  let pixelIndex = 0;

  for (let i = 0; i < gray.length; i++) {
    gray[i] =
      pixels[pixelIndex] * 0.299 +
      pixels[pixelIndex + 1] * 0.587 +
      pixels[pixelIndex + 2] * 0.114;

    pixelIndex += 4;
  }

  return gray;
};

// ============================================
// OPTIMIZED SOBEL CALCULATION
// ============================================

const getSobelFromRows = (
  gray,
  topRow,
  currentRow,
  bottomRow,
  leftX,
  centerX,
  rightX
) => {
  const topLeft = gray[topRow + leftX];
  const top = gray[topRow + centerX];
  const topRight = gray[topRow + rightX];

  const left = gray[currentRow + leftX];
  const right = gray[currentRow + rightX];

  const bottomLeft = gray[bottomRow + leftX];
  const bottom = gray[bottomRow + centerX];
  const bottomRight = gray[bottomRow + rightX];

  const gx =
    -topLeft +
    topRight -
    2 * left +
    2 * right -
    bottomLeft +
    bottomRight;

  const gy =
    -topLeft -
    2 * top -
    topRight +
    bottomLeft +
    2 * bottom +
    bottomRight;

  return Math.sqrt(gx * gx + gy * gy);
};

const getClampedX = (x, width) => {
  if (x < 0) return 0;
  if (x >= width) return width - 1;
  return x;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const topRow = Math.max(0, y - 1) * width;
    const currentRow = y * width;
    const bottomRow = Math.min(height - 1, y + 1) * width;

    for (let x = 0; x < width; x++) {
      const leftX = x > 0 ? x - 1 : 0;
      const rightX = x < width - 1 ? x + 1 : width - 1;

      let edge = getSobelFromRows(
        gray,
        topRow,
        currentRow,
        bottomRow,
        leftX,
        x,
        rightX
      );

      if (edge < threshold) {
        edge = 0;
      }

      const value = clamp(edge) * strength;

      pixels[pixelIndex] = value;
      pixels[pixelIndex + 1] = value;
      pixels[pixelIndex + 2] = value;
      pixels[pixelIndex + 3] = original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  const inverseAmount = 1 - amount;

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const topRow = Math.max(0, y - 1) * width;
    const currentRow = y * width;
    const bottomRow = Math.min(height - 1, y + 1) * width;

    for (let x = 0; x < width; x++) {
      const leftX = x > 0 ? x - 1 : 0;
      const rightX = x < width - 1 ? x + 1 : width - 1;

      const edge = clamp(
        getSobelFromRows(
          gray,
          topRow,
          currentRow,
          bottomRow,
          leftX,
          x,
          rightX
        )
      );

      const value = invert
        ? 255 - edge
        : edge;

      pixels[pixelIndex] =
        original[pixelIndex] * inverseAmount +
        value * amount;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseAmount +
        value * amount;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseAmount +
        value * amount;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  const angle = angleDegrees * Math.PI / 180;

  const offsetX = Math.round(Math.cos(angle));
  const offsetY = Math.round(Math.sin(angle));

  const inverseStrength = 1 - strength;

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const firstY = Math.max(0, y - offsetY);
    const secondY = Math.max(0, Math.min(height - 1, y + offsetY));

    for (let x = 0; x < width; x++) {
      const firstX = getClampedX(x - offsetX, width);
      const secondX = getClampedX(x + offsetX, width);

      const gray1 =
        gray[firstY * width + firstX];

      const gray2 =
        gray[secondY * width + secondX];

      const embossed = clamp(
        128 + (gray1 - gray2) * depth
      );

      pixels[pixelIndex] =
        original[pixelIndex] * inverseStrength +
        embossed * strength;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseStrength +
        embossed * strength;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseStrength +
        embossed * strength;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  const [red, green, blue] = getSafeColor(
    settings.color ?? "#ffffff"
  );

  const radius = Math.max(
    1,
    Math.round(thickness)
  );

  const offsets = [
    [-radius, -radius],
    [0, -radius],
    [radius, -radius],
    [-radius, 0],
    [radius, 0],
    [-radius, radius],
    [0, radius],
    [radius, radius]
  ];

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;

    for (let x = 0; x < width; x++) {
      const center = gray[rowOffset + x];

      let maxDifference = 0;

      for (let j = 0; j < 8; j++) {
        const offset = offsets[j];

        const nx = getClampedX(
          x + offset[0],
          width
        );

        const ny = Math.max(
          0,
          Math.min(height - 1, y + offset[1])
        );

        const neighbor = gray[ny * width + nx];

        const difference = Math.abs(
          center - neighbor
        );

        if (difference > maxDifference) {
          maxDifference = difference;
        }
      }

      const edgeAlpha =
        (maxDifference / 255) * opacity;

      const inverseAlpha = 1 - edgeAlpha;

      pixels[pixelIndex] =
        original[pixelIndex] * inverseAlpha +
        red * edgeAlpha;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseAlpha +
        green * edgeAlpha;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseAlpha +
        blue * edgeAlpha;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  const edgeMultiplier = 0.5 + intensity * 2;
  const inverseAmount = 1 - amount;

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    const nextRow = Math.min(height - 1, y + 1) * width;

    for (let x = 0; x < width; x++) {
      const center = gray[rowOffset + x];

      const right = gray[
        rowOffset + Math.min(width - 1, x + 1)
      ];

      const bottom = gray[nextRow + x];

      const diagonal1 = gray[
        nextRow + Math.min(width - 1, x + 1)
      ];

      const diagonal2 = gray[
        nextRow + Math.max(0, x - 1)
      ];

      const edge =
        Math.abs(center - right) +
        Math.abs(center - bottom) +
        Math.abs(center - diagonal1) * 0.5 +
        Math.abs(center - diagonal2) * 0.5;

      const edgeStrength = clamp(
        edge * edgeMultiplier,
        0,
        255
      );

      const sketchValue = 255 - edgeStrength;

      pixels[pixelIndex] =
        original[pixelIndex] * inverseAmount +
        sketchValue * amount;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseAmount +
        sketchValue * amount;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseAmount +
        sketchValue * amount;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  const colorStep = 255 / (colors - 1);
  const edgeThreshold = 180 - detail * 1.4;

  const inverseStrength = 1 - strength;

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const topRow = Math.max(0, y - 1) * width;
    const currentRow = y * width;
    const bottomRow = Math.min(height - 1, y + 1) * width;

    for (let x = 0; x < width; x++) {
      const red =
        Math.round(original[pixelIndex] / colorStep) *
        colorStep;

      const green =
        Math.round(original[pixelIndex + 1] / colorStep) *
        colorStep;

      const blue =
        Math.round(original[pixelIndex + 2] / colorStep) *
        colorStep;

      const leftX = x > 0 ? x - 1 : 0;
      const rightX = x < width - 1 ? x + 1 : width - 1;

      const edge = getSobelFromRows(
        gray,
        topRow,
        currentRow,
        bottomRow,
        leftX,
        x,
        rightX
      );

      const edgeMask = clamp(
        (edge - edgeThreshold) / 120,
        0,
        1
      );

      const edgeFactor = 1 - edgeMask * 0.9;

      pixels[pixelIndex] =
        original[pixelIndex] * inverseStrength +
        red * edgeFactor * strength;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseStrength +
        green * edgeFactor * strength;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseStrength +
        blue * edgeFactor * strength;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  const { canvas, ctx, imageData } = result;

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const width = source.width;
  const height = source.height;

  const cellSize = dotSize;
  const maxRadius = cellSize * 0.5;

  const columns = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);

  const cellRadii = new Float32Array(
    columns * rows
  );

  const cellCentersX = new Float32Array(columns);
  const cellCentersY = new Float32Array(rows);

  const gray = createGrayBuffer(
    original,
    width,
    height
  );

  // Precompute cell centers.
  for (let x = 0; x < columns; x++) {
    cellCentersX[x] = Math.min(
      x * cellSize + cellSize / 2,
      width - 1
    );
  }

  for (let y = 0; y < rows; y++) {
    cellCentersY[y] = Math.min(
      y * cellSize + cellSize / 2,
      height - 1
    );
  }

  // Calculate one grayscale sample per cell.
  for (let cellY = 0; cellY < rows; cellY++) {
    const centerY = Math.round(cellCentersY[cellY]);

    for (let cellX = 0; cellX < columns; cellX++) {
      const centerX = Math.round(cellCentersX[cellX]);

      const centerIndex =
        centerY * width + centerX;

      const adjusted = clamp(
        128 +
        (gray[centerIndex] - 128) * contrast
      );

      cellRadii[cellY * columns + cellX] =
        (1 - adjusted / 255) * maxRadius;
    }
  }

  const inverseAmount = 1 - amount;

  let pixelIndex = 0;

  for (let y = 0; y < height; y++) {
    const cellY = Math.floor(y / cellSize);
    const centerY = cellCentersY[cellY];
    const dy = y - centerY;
    const dySquared = dy * dy;

    const cellRowOffset = cellY * columns;

    for (let x = 0; x < width; x++) {
      const cellX = Math.floor(x / cellSize);
      const dx = x - cellCentersX[cellX];

      const radius = cellRadii[
        cellRowOffset + cellX
      ];

      const dotValue =
        dx * dx + dySquared <= radius * radius
          ? 0
          : 255;

      pixels[pixelIndex] =
        original[pixelIndex] * inverseAmount +
        dotValue * amount;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseAmount +
        dotValue * amount;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseAmount +
        dotValue * amount;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];

      pixelIndex += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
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

  // Adaptive working resolution.
  // Larger brushes use a smaller working image.
  const maxDimension =
    brushSize >= 20
      ? 440
      : brushSize >= 12
        ? 520
        : 640;

  const scale = Math.min(
    1,
    maxDimension / Math.max(width, height)
  );

  const workWidth = Math.max(
    1,
    Math.round(width * scale)
  );

  const workHeight = Math.max(
    1,
    Math.round(height * scale)
  );

  const workingCanvas = createCanvas(
    workWidth,
    workHeight
  );

  const workingCtx = getContext(workingCanvas);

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
    Math.round(brushSize * 0.5 * scale)
  );

  const diameter = radius * 2 + 1;
  const levels = 8;

  const bins = new Uint32Array(levels);
  const redSums = new Float64Array(levels);
  const greenSums = new Float64Array(levels);
  const blueSums = new Float64Array(levels);

  const gray = createGrayBuffer(
    original,
    workWidth,
    workHeight
  );

  // Precompute clamped neighborhood coordinates.
  const xCoordinates = new Int32Array(
    workWidth * diameter
  );

  const yCoordinates = new Int32Array(
    workHeight * diameter
  );

  for (let x = 0; x < workWidth; x++) {
    const offset = x * diameter;

    for (let dx = -radius; dx <= radius; dx++) {
      xCoordinates[offset + dx + radius] =
        Math.max(
          0,
          Math.min(workWidth - 1, x + dx)
        );
    }
  }

  for (let y = 0; y < workHeight; y++) {
    const offset = y * diameter;

    for (let dy = -radius; dy <= radius; dy++) {
      yCoordinates[offset + dy + radius] =
        Math.max(
          0,
          Math.min(workHeight - 1, y + dy)
        );
    }
  }

  const inverseIntensity = 1 - intensity;

  for (let y = 0; y < workHeight; y++) {
    const yOffset = y * diameter;

    for (let x = 0; x < workWidth; x++) {
      bins.fill(0);
      redSums.fill(0);
      greenSums.fill(0);
      blueSums.fill(0);

      const xOffset = x * diameter;

      for (let dy = 0; dy < diameter; dy++) {
        const ny = yCoordinates[yOffset + dy];
        const rowOffset = ny * workWidth;

        for (let dx = 0; dx < diameter; dx++) {
          const nx = xCoordinates[xOffset + dx];

          const neighborIndex =
            rowOffset + nx;

          const colorIndex =
            neighborIndex * 4;

          const bin = Math.min(
            levels - 1,
            Math.floor(
              gray[neighborIndex] / 256 * levels
            )
          );

          bins[bin]++;

          redSums[bin] += original[colorIndex];
          greenSums[bin] += original[colorIndex + 1];
          blueSums[bin] += original[colorIndex + 2];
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

      const pixelIndex =
        (y * workWidth + x) * 4;

      pixels[pixelIndex] =
        original[pixelIndex] * inverseIntensity +
        (redSums[dominantBin] / count) * intensity;

      pixels[pixelIndex + 1] =
        original[pixelIndex + 1] * inverseIntensity +
        (greenSums[dominantBin] / count) * intensity;

      pixels[pixelIndex + 2] =
        original[pixelIndex + 2] * inverseIntensity +
        (blueSums[dominantBin] / count) * intensity;

      pixels[pixelIndex + 3] =
        original[pixelIndex + 3];
    }
  }

  workingCtx.putImageData(imageData, 0, 0);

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
