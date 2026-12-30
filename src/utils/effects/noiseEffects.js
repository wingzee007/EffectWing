
import { clamp, createCanvas } from "./helpers";

// ========================================
// SHARED HELPERS
// ========================================

const isValidSource = (source) =>
  source &&
  typeof source.getContext === "function" &&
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

const getImageData = (source) => {
  if (!isValidSource(source)) return null;

  try {
    const width = source.width;
    const height = source.height;

    const output = createCanvas(width, height);

    const context = output.getContext("2d", {
      willReadFrequently: true
    });

    if (!context) return null;

    context.drawImage(source, 0, 0);

    const imageData = context.getImageData(
      0,
      0,
      width,
      height
    );

    return {
      output,
      context,
      imageData,
      width,
      height
    };
  } catch {
    return null;
  }
};

// ========================================
// FAST DETERMINISTIC NOISE
// ========================================

// Integer hash replacing expensive Math.sin noise.
// Returns a deterministic value between -1 and 1.

const hashNoise = (x, y = 0, seed = 0) => {
  let value =
    Math.imul(x | 0, 374761393) +
    Math.imul(y | 0, 668265263) +
    Math.imul(seed | 0, 1442695041);

  value = Math.imul(
    value ^ (value >>> 13),
    1274126177
  );

  value ^= value >>> 16;

  return (value >>> 0) / 2147483647.5 - 1;
};

// ========================================
// ADD NOISE
// ========================================

export const applyAddNoise = (canvas, effect) => {
  if (!isValidSource(canvas)) return canvas;

  const settings = getSettings(effect);

  const amount = clamp(
    getNumber(settings.amount, 20),
    0,
    100
  );

  const monochrome = Boolean(
    settings.monochrome ?? false
  );

  if (amount === 0) return canvas;

  const result = getImageData(canvas);

  if (!result) return canvas;

  const { context, imageData } = result;

  const pixels = imageData.data;
  const strength = amount * 1.27;

  try {
    for (let i = 0; i < pixels.length; i += 4) {
      const pixelIndex = i >> 2;

      const noise = monochrome
        ? hashNoise(pixelIndex + 1) * strength
        : 0;

      const redNoise = monochrome
        ? noise
        : hashNoise(pixelIndex + 1001) * strength;

      const greenNoise = monochrome
        ? noise
        : hashNoise(pixelIndex + 2001) * strength;

      const blueNoise = monochrome
        ? noise
        : hashNoise(pixelIndex + 3001) * strength;

      pixels[i] = clamp(
        pixels[i] + redNoise
      );

      pixels[i + 1] = clamp(
        pixels[i + 1] + greenNoise
      );

      pixels[i + 2] = clamp(
        pixels[i + 2] + blueNoise
      );
    }

    context.putImageData(imageData, 0, 0);

    return result.output;
  } catch (error) {
    console.warn("Add Noise failed:", error);
    return canvas;
  }
};

// ========================================
// FILM GRAIN
// ========================================

export const applyFilmGrain = (canvas, effect) => {
  if (!isValidSource(canvas)) return canvas;

  const settings = getSettings(effect);

  const amount = clamp(
    getNumber(settings.amount, 25),
    0,
    100
  );

  const size = clamp(
    getNumber(settings.size, 50),
    1,
    100
  );

  if (amount === 0) return canvas;

  const result = getImageData(canvas);

  if (!result) return canvas;

  const {
    context,
    imageData,
    width,
    height
  } = result;

  const pixels = imageData.data;

  const strength = amount * 1.27;

  const blockSize = Math.max(
    1,
    Math.round(size / 12)
  );

  try {
    for (let y = 0; y < height; y++) {
      const grainY = Math.floor(y / blockSize);

      for (let x = 0; x < width; x++) {
        const grainX = Math.floor(x / blockSize);

        const noise =
          hashNoise(grainX, grainY) * strength;

        const index = (y * width + x) * 4;

        pixels[index] = clamp(
          pixels[index] + noise
        );

        pixels[index + 1] = clamp(
          pixels[index + 1] + noise
        );

        pixels[index + 2] = clamp(
          pixels[index + 2] + noise
        );
      }
    }

    context.putImageData(imageData, 0, 0);

    return result.output;
  } catch (error) {
    console.warn("Film Grain failed:", error);
    return canvas;
  }
};

// ========================================
// FILM EFFECT
// ========================================

export const applyFilmEffect = (canvas, effect) => {
  if (!isValidSource(canvas)) return canvas;

  const settings = getSettings(effect);

  const intensity = clamp(
    getNumber(settings.intensity, 60),
    0,
    100
  ) / 100;

  const grain = clamp(
    getNumber(settings.grain, 20),
    0,
    100
  ) / 100;

  const fade = clamp(
    getNumber(settings.fade, 10),
    0,
    100
  ) / 100;

  if (intensity === 0) return canvas;

  const result = getImageData(canvas);

  if (!result) return canvas;

  const {
    context,
    imageData,
    width,
    height
  } = result;

  const pixels = imageData.data;

  const blockSize = grain > 0.5 ? 2 : 1;
  const grainStrength = grain * 35 * intensity;

  try {
    for (let y = 0; y < height; y++) {
      const grainY = Math.floor(y / blockSize);

      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const originalR = pixels[index];
        const originalG = pixels[index + 1];
        const originalB = pixels[index + 2];

        // Warm film tone.
        const warmR = originalR + 8;
        const warmG = originalG + 3;
        const warmB = originalB - 6;

        // Faded film appearance.
        const fadedR = warmR + (128 - warmR) * fade;
        const fadedG = warmG + (128 - warmG) * fade;
        const fadedB = warmB + (128 - warmB) * fade;

        // Deterministic film grain.
        const noise = grain > 0
          ? hashNoise(
              Math.floor(x / blockSize),
              grainY
            ) * grainStrength
          : 0;

        pixels[index] = clamp(
          originalR +
          (fadedR - originalR) * intensity +
          noise
        );

        pixels[index + 1] = clamp(
          originalG +
          (fadedG - originalG) * intensity +
          noise
        );

        pixels[index + 2] = clamp(
          originalB +
          (fadedB - originalB) * intensity +
          noise
        );
      }
    }

    context.putImageData(imageData, 0, 0);

    return result.output;
  } catch (error) {
    console.warn("Film Effect failed:", error);
    return canvas;
  }
};

// ========================================
// VHS EFFECT
// ========================================

export const applyVHSEffect = (canvas, effect) => {
  if (!isValidSource(canvas)) return canvas;

  const settings = getSettings(effect);

  const intensity = clamp(
    getNumber(settings.intensity, 60),
    0,
    100
  ) / 100;

  const noiseAmount = clamp(
    getNumber(settings.noise, 30),
    0,
    100
  ) / 100;

  const distortion = clamp(
    getNumber(settings.distortion, 20),
    0,
    100
  ) / 100;

  if (intensity === 0) return canvas;

  const result = getImageData(canvas);

  if (!result) return canvas;

  const {
    context,
    imageData,
    width,
    height
  } = result;

  const pixels = imageData.data;

  const source = new Uint8ClampedArray(pixels);

  const noiseStrength = noiseAmount * 45;

  try {
    for (let y = 0; y < height; y++) {
      const jitter = Math.round(
        Math.sin(y * 0.08) * distortion * 8
      );

      const scanline = y % 3 === 0 ? 0.94 : 1;

      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const sourceX = clamp(
          x + jitter,
          0,
          width - 1
        );

        const sourceIndex =
          (y * width + sourceX) * 4;

        const noise = noiseStrength > 0
          ? hashNoise(x, y) * noiseStrength
          : 0;

        const originalR = source[index];
        const originalG = source[index + 1];
        const originalB = source[index + 2];

        const distortedR = source[sourceIndex];
        const distortedG = source[sourceIndex + 1];
        const distortedB = source[sourceIndex + 2];

        const red = distortedR + noise + 3;
        const green = distortedG + noise;
        const blue = distortedB + noise - 3;

        pixels[index] = clamp(
          originalR +
          (red * scanline - originalR) * intensity
        );

        pixels[index + 1] = clamp(
          originalG +
          (green * scanline - originalG) * intensity
        );

        pixels[index + 2] = clamp(
          originalB +
          (blue * scanline - originalB) * intensity
        );
      }
    }

    context.putImageData(imageData, 0, 0);

    return result.output;
  } catch (error) {
    console.warn("VHS Effect failed:", error);
    return canvas;
  }
};

// ========================================
// NOISE REDUCTION
// ========================================

export const applyNoiseReduction = (canvas, effect) => {
  if (!isValidSource(canvas)) return canvas;

  const settings = getSettings(effect);

  const strength = clamp(
    getNumber(settings.strength, 50),
    0,
    100
  ) / 100;

  if (strength === 0) return canvas;

  const result = getImageData(canvas);

  if (!result) return canvas;

  const {
    context,
    imageData,
    width,
    height
  } = result;

  const pixels = imageData.data;

  try {
    const pixelCount = width * height;

    // Horizontal 3-pixel sums for RGB.
    // Uint16 is sufficient because maximum sum is 765.
    const horizontal = new Uint16Array(
      pixelCount * 3
    );

    // ====================================
    // HORIZONTAL PASS
    // ====================================

    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;

      for (let x = 0; x < width; x++) {
        const leftX = x > 0 ? x - 1 : 0;
        const rightX = x < width - 1 ? x + 1 : width - 1;

        const centerIndex = (rowOffset + x) * 4;
        const leftIndex = (rowOffset + leftX) * 4;
        const rightIndex = (rowOffset + rightX) * 4;

        const horizontalIndex = (rowOffset + x) * 3;

        horizontal[horizontalIndex] =
          pixels[leftIndex] +
          pixels[centerIndex] +
          pixels[rightIndex];

        horizontal[horizontalIndex + 1] =
          pixels[leftIndex + 1] +
          pixels[centerIndex + 1] +
          pixels[rightIndex + 1];

        horizontal[horizontalIndex + 2] =
          pixels[leftIndex + 2] +
          pixels[centerIndex + 2] +
          pixels[rightIndex + 2];
      }
    }

    // ====================================
    // VERTICAL PASS
    // ====================================

    for (let y = 0; y < height; y++) {
      const topY = y > 0 ? y - 1 : 0;
      const bottomY = y < height - 1 ? y + 1 : height - 1;

      const rowOffset = y * width;
      const topOffset = topY * width;
      const bottomOffset = bottomY * width;

      for (let x = 0; x < width; x++) {
        const pixelIndex = (rowOffset + x) * 4;
        const topIndex = (topOffset + x) * 3;
        const centerIndex = (rowOffset + x) * 3;
        const bottomIndex = (bottomOffset + x) * 3;

        for (let channel = 0; channel < 3; channel++) {
          const average = (
            horizontal[topIndex + channel] +
            horizontal[centerIndex + channel] +
            horizontal[bottomIndex + channel]
          ) / 9;

          const original = pixels[pixelIndex + channel];

          pixels[pixelIndex + channel] =
            original +
            (average - original) * strength;
        }
      }
    }

    context.putImageData(imageData, 0, 0);

    return result.output;
  } catch (error) {
    console.warn("Noise Reduction failed:", error);
    return canvas;
  }
};
