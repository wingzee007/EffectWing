
import { clamp, createCanvas } from "./helpers";

// ========================================
// SHARED HELPERS
// ========================================

const isValidSource = (source) =>
  source &&
  Number.isInteger(source.width) &&
  Number.isInteger(source.height) &&
  source.width > 0 &&
  source.height > 0;

const getSettings = (effect) => {
  return effect?.settings &&
    typeof effect.settings === "object" &&
    !Array.isArray(effect.settings)
    ? effect.settings
    : {};
};

const getNumber = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const getSourcePixels = (source) => {
  if (!isValidSource(source)) return null;

  try {
    const width = source.width;
    const height = source.height;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!ctx) return null;

    ctx.drawImage(source, 0, 0);

    const imageData = ctx.getImageData(
      0,
      0,
      width,
      height
    );

    return {
      width,
      height,
      canvas,
      ctx,
      imageData
    };
  } catch (error) {
    console.warn("Unable to read distortion source:", error);
    return null;
  }
};

const createPixelSampler = (pixels, width, height) => {
  return (x, y, channel) => {
    x = clamp(x, 0, width - 1);
    y = clamp(y, 0, height - 1);

    const x0 = Math.floor(x);
    const y0 = Math.floor(y);

    const x1 = Math.min(x0 + 1, width - 1);
    const y1 = Math.min(y0 + 1, height - 1);

    const fx = x - x0;
    const fy = y - y0;

    const topLeft =
      pixels[(y0 * width + x0) * 4 + channel];

    const topRight =
      pixels[(y0 * width + x1) * 4 + channel];

    const bottomLeft =
      pixels[(y1 * width + x0) * 4 + channel];

    const bottomRight =
      pixels[(y1 * width + x1) * 4 + channel];

    const top =
      topLeft + (topRight - topLeft) * fx;

    const bottom =
      bottomLeft + (bottomRight - bottomLeft) * fx;

    return top + (bottom - top) * fy;
  };
};

// ========================================
// RGB SPLIT
// ========================================

export const applyRGBSplit = (source, effect) => {
  if (!isValidSource(source)) return source;

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const distance = clamp(
    getNumber(settings.distance, 5),
    0,
    30
  );

  const angle =
    getNumber(settings.angle, 0) * Math.PI / 180;

  if (distance === 0) return source;

  const dx = Math.cos(angle) * distance;
  const dy = Math.sin(angle) * distance;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.imageData.data;

  try {
    const resultCanvas = createCanvas(width, height);

    const resultCtx = resultCanvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!resultCtx) return source;

    const resultData = resultCtx.createImageData(
      width,
      height
    );

    const dst = resultData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const redX = clamp(
          Math.round(x - dx),
          0,
          width - 1
        );

        const redY = clamp(
          Math.round(y - dy),
          0,
          height - 1
        );

        const blueX = clamp(
          Math.round(x + dx),
          0,
          width - 1
        );

        const blueY = clamp(
          Math.round(y + dy),
          0,
          height - 1
        );

        const redIndex = (redY * width + redX) * 4;
        const blueIndex = (blueY * width + blueX) * 4;

        dst[index] = src[redIndex];
        dst[index + 1] = src[index + 1];
        dst[index + 2] = src[blueIndex + 2];

        // Preserve original pixel transparency.
        dst[index + 3] = src[index + 3];
      }
    }

    resultCtx.putImageData(resultData, 0, 0);

    return resultCanvas;
  } catch (error) {
    console.warn("RGB Split failed:", error);
    return source;
  }
};

// ========================================
// WAVE DISTORTION
// ========================================

export const applyWave = (source, effect) => {
  if (!isValidSource(source)) return source;

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const amplitude = clamp(
    getNumber(settings.amplitude, 10),
    0,
    100
  );

  const frequency = clamp(
    getNumber(settings.frequency, 5),
    1,
    30
  );

  const angle =
    getNumber(settings.angle, 0) * Math.PI / 180;

  if (amplitude === 0) return source;

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const minProjection =
    Math.min(0, cos * (width - 1)) +
    Math.min(0, sin * (height - 1));

  const maxProjection =
    Math.max(0, cos * (width - 1)) +
    Math.max(0, sin * (height - 1));

  const projectionRange = Math.max(
    1,
    maxProjection - minProjection
  );

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.imageData.data;

  const sample = createPixelSampler(
    src,
    width,
    height
  );

  try {
    const resultCanvas = createCanvas(width, height);

    const resultCtx = resultCanvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!resultCtx) return source;

    const resultData = resultCtx.createImageData(
      width,
      height
    );

    const dst = resultData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const projection = x * cos + y * sin;

        const normalized =
          (projection - minProjection) / projectionRange;

        const phase =
          normalized * frequency * Math.PI * 2;

        const displacement =
          Math.sin(phase) * amplitude;

        // Displace perpendicular to wave direction.
        const sourceX = x + sin * displacement;
        const sourceY = y - cos * displacement;

        dst[index] = sample(sourceX, sourceY, 0);
        dst[index + 1] = sample(sourceX, sourceY, 1);
        dst[index + 2] = sample(sourceX, sourceY, 2);
        dst[index + 3] = sample(sourceX, sourceY, 3);
      }
    }

    resultCtx.putImageData(resultData, 0, 0);

    return resultCanvas;
  } catch (error) {
    console.warn("Wave distortion failed:", error);
    return source;
  }
};

// ========================================
// RIPPLE DISTORTION
// ========================================

export const applyRipple = (source, effect) => {
  if (!isValidSource(source)) return source;

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const strength = clamp(
    getNumber(settings.strength, 30),
    0,
    100
  );

  const wavelength = clamp(
    getNumber(settings.wavelength, 20),
    1,
    100
  );

  if (strength === 0) return source;

  const centerX = width / 2;
  const centerY = height / 2;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.imageData.data;

  const sample = createPixelSampler(
    src,
    width,
    height
  );

  try {
    const resultCanvas = createCanvas(width, height);

    const resultCtx = resultCanvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!resultCtx) return source;

    const resultData = resultCtx.createImageData(
      width,
      height
    );

    const dst = resultData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const dx = x - centerX;
        const dy = y - centerY;

        const distance = Math.sqrt(
          dx * dx + dy * dy
        );

        let sourceX = x;
        let sourceY = y;

        if (distance > 0) {
          const phase =
            (distance / wavelength) * Math.PI * 2;

          const displacement =
            Math.sin(phase) * strength;

          const directionX = dx / distance;
          const directionY = dy / distance;

          sourceX =
            x + directionX * displacement;

          sourceY =
            y + directionY * displacement;
        }

        dst[index] = sample(sourceX, sourceY, 0);
        dst[index + 1] = sample(sourceX, sourceY, 1);
        dst[index + 2] = sample(sourceX, sourceY, 2);
        dst[index + 3] = sample(sourceX, sourceY, 3);
      }
    }

    resultCtx.putImageData(resultData, 0, 0);

    return resultCanvas;
  } catch (error) {
    console.warn("Ripple distortion failed:", error);
    return source;
  }
};

// ========================================
// TWIRL DISTORTION
// ========================================

export const applyTwirl = (source, effect) => {
  if (!isValidSource(source)) return source;

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const angle = clamp(
    getNumber(settings.angle, 90),
    -360,
    360
  );

  const radiusPercent = clamp(
    getNumber(settings.radius, 50),
    0,
    100
  );

  if (angle === 0 || radiusPercent === 0) {
    return source;
  }

  const centerX = (width - 1) / 2;
  const centerY = (height - 1) / 2;

  // Radius is relative to the smaller image dimension.
  const radius =
    Math.min(width, height) * radiusPercent / 100;

  if (radius <= 0) return source;

  const maxAngle = angle * Math.PI / 180;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.imageData.data;

  const sample = createPixelSampler(
    src,
    width,
    height
  );

  try {
    const resultCanvas = createCanvas(width, height);

    const resultCtx = resultCanvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!resultCtx) return source;

    const resultData = resultCtx.createImageData(
      width,
      height
    );

    const dst = resultData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const dx = x - centerX;
        const dy = y - centerY;

        const distance = Math.sqrt(
          dx * dx + dy * dy
        );

        let sourceX = x;
        let sourceY = y;

        if (distance < radius) {
          // Strongest rotation at the centre.
          const falloff = 1 - distance / radius;

          const rotation =
            maxAngle * falloff * falloff;

          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);

          sourceX =
            centerX + dx * cos - dy * sin;

          sourceY =
            centerY + dx * sin + dy * cos;
        }

        dst[index] = sample(sourceX, sourceY, 0);
        dst[index + 1] = sample(sourceX, sourceY, 1);
        dst[index + 2] = sample(sourceX, sourceY, 2);
        dst[index + 3] = sample(sourceX, sourceY, 3);
      }
    }

    resultCtx.putImageData(resultData, 0, 0);

    return resultCanvas;
  } catch (error) {
    console.warn("Twirl distortion failed:", error);
    return source;
  }
};

// ========================================
// PIXELATE
// ========================================

export const applyPixelate = (canvas, effect) => {
  if (!isValidSource(canvas)) return canvas;

  const settings = getSettings(effect);

  const sizeValue = getNumber(settings.size, 10);

  const pixelSize = clamp(
    Math.round(sizeValue),
    2,
    100
  );

  const width = canvas.width;
  const height = canvas.height;

  try {
    const output = createCanvas(width, height);
    const context = output.getContext("2d");

    if (!context) return canvas;

    const smallWidth = Math.max(
      1,
      Math.ceil(width / pixelSize)
    );

    const smallHeight = Math.max(
      1,
      Math.ceil(height / pixelSize)
    );

    const smallCanvas = createCanvas(
      smallWidth,
      smallHeight
    );

    const smallContext = smallCanvas.getContext("2d");

    if (!smallContext) return canvas;

    // Disable smoothing to create crisp pixel blocks.
    smallContext.imageSmoothingEnabled = false;

    smallContext.drawImage(
      canvas,
      0,
      0,
      smallWidth,
      smallHeight
    );

    context.imageSmoothingEnabled = false;

    context.drawImage(
      smallCanvas,
      0,
      0,
      smallWidth,
      smallHeight,
      0,
      0,
      width,
      height
    );

    return output;
  } catch (error) {
    console.warn("Pixelate effect failed:", error);
    return canvas;
  }
};

// ========================================
// CHROMATIC ABERRATION
// ========================================

export const applyChromaticAberration = (source, effect) => {
  if (!isValidSource(source)) return source;

  const settings = getSettings(effect);

  const width = source.width;
  const height = source.height;

  const amount = clamp(
    getNumber(settings.amount, 10),
    0,
    50
  );

  const angle =
    getNumber(settings.angle, 0) * Math.PI / 180;

  if (amount === 0) return source;

  const dx = Math.cos(angle) * amount;
  const dy = Math.sin(angle) * amount;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.imageData.data;

  try {
    const resultCanvas = createCanvas(width, height);

    const resultCtx = resultCanvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!resultCtx) return source;

    const resultData = resultCtx.createImageData(
      width,
      height
    );

    const dst = resultData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        // Red channel shifts in one direction.
        const redX = clamp(
          Math.round(x - dx),
          0,
          width - 1
        );

        const redY = clamp(
          Math.round(y - dy),
          0,
          height - 1
        );

        // Blue channel shifts in the opposite direction.
        const blueX = clamp(
          Math.round(x + dx),
          0,
          width - 1
        );

        const blueY = clamp(
          Math.round(y + dy),
          0,
          height - 1
        );

        const redIndex = (redY * width + redX) * 4;
        const blueIndex = (blueY * width + blueX) * 4;

        dst[index] = src[redIndex];
        dst[index + 1] = src[index + 1];
        dst[index + 2] = src[blueIndex + 2];

        // Preserve original pixel transparency.
        dst[index + 3] = src[index + 3];
      }
    }

    resultCtx.putImageData(resultData, 0, 0);

    return resultCanvas;
  } catch (error) {
    console.warn("Chromatic Aberration failed:", error);
    return source;
  }
};
