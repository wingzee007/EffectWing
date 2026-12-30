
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
  const settings = effect?.settings;

  return settings &&
    typeof settings === "object" &&
    !Array.isArray(settings)
    ? settings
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
    const context = canvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!context) return null;

    context.drawImage(source, 0, 0);

    return {
      width,
      height,
      pixels: context.getImageData(
        0,
        0,
        width,
        height
      ).data
    };
  } catch (error) {
    console.warn("Unable to read distortion source:", error);
    return null;
  }
};

const createOutput = (width, height) => {
  const canvas = createCanvas(width, height);

  const context = canvas.getContext("2d");

  if (!context) return null;

  return {
    canvas,
    context,
    imageData: context.createImageData(width, height)
  };
};

const writeBilinearPixel = (
  pixels,
  destination,
  width,
  height,
  x,
  y,
  outputIndex
) => {
  // Clamp coordinates once for all four channels.
  x = Math.max(0, Math.min(width - 1, x));
  y = Math.max(0, Math.min(height - 1, y));

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);

  const x1 = Math.min(x0 + 1, width - 1);
  const y1 = Math.min(y0 + 1, height - 1);

  const fx = x - x0;
  const fy = y - y0;

  const topLeft = (y0 * width + x0) * 4;
  const topRight = (y0 * width + x1) * 4;
  const bottomLeft = (y1 * width + x0) * 4;
  const bottomRight = (y1 * width + x1) * 4;

  const topWeight = 1 - fx;
  const bottomWeight = fx;

  const leftWeight = 1 - fy;
  const rightWeight = fy;

  for (let channel = 0; channel < 4; channel++) {
    const top =
      pixels[topLeft + channel] * topWeight +
      pixels[topRight + channel] * bottomWeight;

    const bottom =
      pixels[bottomLeft + channel] * topWeight +
      pixels[bottomRight + channel] * bottomWeight;

    destination[outputIndex + channel] =
      top * leftWeight + bottom * rightWeight;
  }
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

  if (distance === 0) return source;

  const angle =
    getNumber(settings.angle, 0) * Math.PI / 180;

  const dx = Math.cos(angle) * distance;
  const dy = Math.sin(angle) * distance;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.pixels;

  try {
    const output = createOutput(width, height);

    if (!output) return source;

    const { canvas, context, imageData } = output;
    const dst = imageData.data;

    const redOffsetX = -dx;
    const redOffsetY = -dy;

    const blueOffsetX = dx;
    const blueOffsetY = dy;

    for (let y = 0; y < height; y++) {
      const row = y * width;

      const redY = Math.max(
        0,
        Math.min(height - 1, Math.round(y + redOffsetY))
      );

      const blueY = Math.max(
        0,
        Math.min(height - 1, Math.round(y + blueOffsetY))
      );

      const redRow = redY * width * 4;
      const blueRow = blueY * width * 4;
      const originalRow = row * 4;

      for (let x = 0; x < width; x++) {
        const index = originalRow + x * 4;

        const redX = Math.max(
          0,
          Math.min(width - 1, Math.round(x + redOffsetX))
        );

        const blueX = Math.max(
          0,
          Math.min(width - 1, Math.round(x + blueOffsetX))
        );

        const redIndex = redRow + redX * 4;
        const blueIndex = blueRow + blueX * 4;

        dst[index] = src[redIndex];
        dst[index + 1] = src[index + 1];
        dst[index + 2] = src[blueIndex + 2];
        dst[index + 3] = src[index + 3];
      }
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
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

  if (amplitude === 0) return source;

  const angle =
    getNumber(settings.angle, 0) * Math.PI / 180;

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

  const phaseMultiplier =
    frequency * Math.PI * 2 / projectionRange;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.pixels;

  try {
    const output = createOutput(width, height);

    if (!output) return source;

    const { canvas, context, imageData } = output;
    const dst = imageData.data;

    const displacementX = sin;
    const displacementY = -cos;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      const rowProjection = y * sin;

      for (let x = 0; x < width; x++) {
        const projection = x * cos + rowProjection;

        const phase =
          (projection - minProjection) * phaseMultiplier;

        const displacement =
          Math.sin(phase) * amplitude;

        const sourceX =
          x + displacementX * displacement;

        const sourceY =
          y + displacementY * displacement;

        const index = (row + x) * 4;

        writeBilinearPixel(
          src,
          dst,
          width,
          height,
          sourceX,
          sourceY,
          index
        );
      }
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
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

  const phaseMultiplier =
    Math.PI * 2 / wavelength;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.pixels;

  try {
    const output = createOutput(width, height);

    if (!output) return source;

    const { canvas, context, imageData } = output;
    const dst = imageData.data;

    for (let y = 0; y < height; y++) {
      const dy = y - centerY;
      const row = y * width;

      for (let x = 0; x < width; x++) {
        const dx = x - centerX;

        const distance = Math.sqrt(
          dx * dx + dy * dy
        );

        let sourceX = x;
        let sourceY = y;

        if (distance > 0) {
          const displacement =
            Math.sin(distance * phaseMultiplier) *
            strength;

          const scale = displacement / distance;

          sourceX = x + dx * scale;
          sourceY = y + dy * scale;
        }

        const index = (row + x) * 4;

        writeBilinearPixel(
          src,
          dst,
          width,
          height,
          sourceX,
          sourceY,
          index
        );
      }
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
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

  const radius =
    Math.min(width, height) * radiusPercent / 100;

  if (radius <= 0) return source;

  const maxAngle = angle * Math.PI / 180;
  const inverseRadius = 1 / radius;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.pixels;

  try {
    const output = createOutput(width, height);

    if (!output) return source;

    const { canvas, context, imageData } = output;
    const dst = imageData.data;

    for (let y = 0; y < height; y++) {
      const dy = y - centerY;
      const row = y * width;

      for (let x = 0; x < width; x++) {
        const dx = x - centerX;

        const distance = Math.sqrt(
          dx * dx + dy * dy
        );

        let sourceX = x;
        let sourceY = y;

        if (distance < radius) {
          const falloff =
            1 - distance * inverseRadius;

          const rotation =
            maxAngle * falloff * falloff;

          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);

          sourceX =
            centerX + dx * cos - dy * sin;

          sourceY =
            centerY + dx * sin + dy * cos;
        }

        const index = (row + x) * 4;

        writeBilinearPixel(
          src,
          dst,
          width,
          height,
          sourceX,
          sourceY,
          index
        );
      }
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
  } catch (error) {
    console.warn("Twirl distortion failed:", error);
    return source;
  }
};

// ========================================
// PIXELATE
// ========================================

export const applyPixelate = (source, effect) => {
  if (!isValidSource(source)) return source;

  const settings = getSettings(effect);

  const pixelSize = clamp(
    Math.round(getNumber(settings.size, 10)),
    2,
    100
  );

  const width = source.width;
  const height = source.height;

  try {
    const output = createCanvas(width, height);
    const context = output.getContext("2d");

    if (!context) return source;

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

    if (!smallContext) return source;

    smallContext.imageSmoothingEnabled = false;

    smallContext.drawImage(
      source,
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
    return source;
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

  if (amount === 0) return source;

  const angle =
    getNumber(settings.angle, 0) * Math.PI / 180;

  const dx = Math.cos(angle) * amount;
  const dy = Math.sin(angle) * amount;

  const sourceResult = getSourcePixels(source);

  if (!sourceResult) return source;

  const src = sourceResult.pixels;

  try {
    const output = createOutput(width, height);

    if (!output) return source;

    const { canvas, context, imageData } = output;
    const dst = imageData.data;

    for (let y = 0; y < height; y++) {
      const originalRow = y * width * 4;

      const redY = Math.max(
        0,
        Math.min(height - 1, Math.round(y - dy))
      );

      const blueY = Math.max(
        0,
        Math.min(height - 1, Math.round(y + dy))
      );

      const redRow = redY * width * 4;
      const blueRow = blueY * width * 4;

      for (let x = 0; x < width; x++) {
        const index = originalRow + x * 4;

        const redX = Math.max(
          0,
          Math.min(width - 1, Math.round(x - dx))
        );

        const blueX = Math.max(
          0,
          Math.min(width - 1, Math.round(x + dx))
        );

        const redIndex = redRow + redX * 4;
        const blueIndex = blueRow + blueX * 4;

        dst[index] = src[redIndex];
        dst[index + 1] = src[index + 1];
        dst[index + 2] = src[blueIndex + 2];
        dst[index + 3] = src[index + 3];
      }
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
  } catch (error) {
    console.warn("Chromatic Aberration failed:", error);
    return source;
  }
};
