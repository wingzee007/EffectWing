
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

  // Deterministic noise for each pixel.
  const noiseAt = (value) => {
    const result = Math.sin(value * 12.9898) * 43758.5453;
    return (result - Math.floor(result)) * 2 - 1;
  };

  try {
    for (let i = 0; i < pixels.length; i += 4) {
      const pixelIndex = i / 4;

      const noise =
        noiseAt(pixelIndex + 1) * strength;

      const redNoise = monochrome
        ? noise
        : noiseAt(pixelIndex + 1001) * strength;

      const greenNoise = monochrome
        ? noise
        : noiseAt(pixelIndex + 2001) * strength;

      const blueNoise = monochrome
        ? noise
        : noiseAt(pixelIndex + 3001) * strength;

      pixels[i] = clamp(
        pixels[i] + redNoise
      );

      pixels[i + 1] = clamp(
        pixels[i + 1] + greenNoise
      );

      pixels[i + 2] = clamp(
        pixels[i + 2] + blueNoise
      );

      // Original alpha is preserved.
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

  const { context, imageData, width, height } = result;

  const pixels = imageData.data;

  const strength = amount * 1.27;

  const blockSize = Math.max(
    1,
    Math.round(size / 12)
  );

const noiseCache = new Map();

const noiseAt = (x, y) => {
  const key = `${x},${y}`;

  if (noiseCache.has(key)) {
    return noiseCache.get(key);
  }

  const value =
    Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;

  const noise = (value - Math.floor(value)) * 2 - 1;

  noiseCache.set(key, noise);

  return noise;
};

  try {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const grainX = Math.floor(x / blockSize);
        const grainY = Math.floor(y / blockSize);

        const noise =
          noiseAt(grainX, grainY) * strength;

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

        // Original alpha is preserved.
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

  const { context, imageData, width, height } = result;

  const pixels = imageData.data;

  const blockSize = grain > 0.5 ? 2 : 1;

  const noiseAt = (x, y) => {
    const value = Math.sin(
      x * 12.9898 + y * 78.233
    ) * 43758.5453;

    return (value - Math.floor(value)) * 2 - 1;
  };

  try {
    for (let y = 0; y < height; y++) {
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

        // Film grain.
        const noise = noiseAt(
          Math.floor(x / blockSize),
          Math.floor(y / blockSize)
        ) * grain * 35;

        pixels[index] = clamp(
          originalR +
          (fadedR - originalR) * intensity +
          noise * intensity
        );

        pixels[index + 1] = clamp(
          originalG +
          (fadedG - originalG) * intensity +
          noise * intensity
        );

        pixels[index + 2] = clamp(
          originalB +
          (fadedB - originalB) * intensity +
          noise * intensity
        );

        // Original alpha is preserved.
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

  const { context, imageData, width, height } = result;

  const source = new Uint8ClampedArray(imageData.data);
  const pixels = imageData.data;

  const noiseAt = (x, y) => {
    const value = Math.sin(
      x * 12.9898 + y * 78.233
    ) * 43758.5453;

    return (value - Math.floor(value)) * 2 - 1;
  };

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

        const noise =
          noiseAt(x, y) * noiseAmount * 45;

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

        // Original alpha is preserved.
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

  const { context, imageData, width, height } = result;

  const original = new Uint8ClampedArray(imageData.data);
  const pixels = imageData.data;

  try {
    // Keep the original 3x3 averaging algorithm.
    // Outer border pixels remain unchanged.
    for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        for (let channel = 0; channel < 3; channel++) {
          let total = 0;

          // Average surrounding 3x3 pixel area.
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const neighborX = clamp(x + dx, 0, width - 1);
              const neighborY = clamp(y + dy, 0, height - 1);

              const neighborIndex =
                (neighborY * width + neighborX) * 4 + channel;

              total += original[neighborIndex];
            }
          }

          const average = total / 9;

          pixels[index + channel] =
            original[index + channel] +
            (average - original[index + channel]) * strength;
        }

        // Original alpha is preserved.
      }
    }

    context.putImageData(imageData, 0, 0);

    return result.output;
  } catch (error) {
    console.warn("Noise Reduction failed:", error);
    return canvas;
  }
};
