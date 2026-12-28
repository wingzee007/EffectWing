
import {
  preparePixelEffects,
  processPreparedPixel
} from "./effects/pixelEffects.js";

import {
  clamp,
  applyGlowEffect,
  applySoftGlow,
  applyLongShadow,
  applyRadialShadow,
  applyBumpMap,
  applyRays,
  applyFourColorGradient,
  applyGradientOverlay,
  createCanvas,
  applyGaussianBlur,
  applyMotionBlur,
  applyRadialBlur,
  applyLensBlur,
  applyZoomBlur,
  applyEdgeDetect,
  applyFindEdges,
  applyEmboss,
  applyOutline,
  applySketch,
  applyRGBSplit,
  applyChromaticAberration,
  applyWave,
  applyTwirl,
  applyRipple,
  applyPixelate,
  applyLinearGradient,
  applyRadialGradient,
  applyAddNoise,
  applyFilmGrain,
  applyNoiseReduction,
  applyFilmEffect,
  applyCartoon,
  applyHalftone,
  applyOilPaint,
  applyVHSEffect
} from "./effects";

// ========================================
// CANVAS VALIDATION
// ========================================

const isValidCanvas = (canvas) => {
  return Boolean(
    canvas &&
    typeof canvas.getContext === "function" &&
    Number.isInteger(canvas.width) &&
    Number.isInteger(canvas.height) &&
    canvas.width > 0 &&
    canvas.height > 0
  );
};

// ========================================
// IMAGE DIMENSIONS
// ========================================

const getImageDimensions = (image) => {
  const width = image?.naturalWidth || image?.width;
  const height = image?.naturalHeight || image?.height;

  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }

  return { width, height };
};

// ========================================
// ADJUSTMENT VALIDATION
// ========================================

const getAdjustmentValue = (value) => {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
};

// ========================================
// PIXEL EFFECT TYPES
// ========================================

const PIXEL_EFFECT_TYPES = new Set([
  "brightness-contrast",
  "exposure-gamma",
  "hue-shift",
  "color-tune",
  "saturation-vibrance",
  "invert",
  "grayscale",
  "monochrome",
  "duotone",
  "color-balance",
  "color-temperature",
  "colorize",
  "highlights-shadows",
  "posterize",
  "gradient-map",
  "palette-map",
  "spectral-map",
  "hot-color",
  "replace-color",
  "solid-color",
  "spot-color",
  "vintage",
  "threshold"
]);

const isPixelEffect = (effect) => {
  return Boolean(
    effect &&
    typeof effect === "object" &&
    PIXEL_EFFECT_TYPES.has(effect.type)
  );
};

// ========================================
// OPTIMIZED PIXEL EFFECT PROCESSING
// ========================================

const applyPixelEffects = (canvas, effects) => {
  if (!isValidCanvas(canvas)) return canvas;

  if (!Array.isArray(effects) || effects.length === 0) {
    return canvas;
  }

  try {
    const preparedEffects = preparePixelEffects(effects);

    if (
      !Array.isArray(preparedEffects) ||
      preparedEffects.length === 0
    ) {
      return canvas;
    }

    const context = canvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!context) return canvas;

    const width = canvas.width;
    const height = canvas.height;

    const imageData = context.getImageData(
      0,
      0,
      width,
      height
    );

    const pixels = imageData.data;

    // Process RGB channels while preserving alpha.
    for (let i = 0; i < pixels.length; i += 4) {
      let r = pixels[i];
      let g = pixels[i + 1];
      let b = pixels[i + 2];

      for (let j = 0; j < preparedEffects.length; j++) {
        const result = processPreparedPixel(
          r,
          g,
          b,
          preparedEffects[j]
        );

        if (
          !Array.isArray(result) ||
          result.length < 3 ||
          !Number.isFinite(result[0]) ||
          !Number.isFinite(result[1]) ||
          !Number.isFinite(result[2])
        ) {
          continue;
        }

        r = clamp(result[0]);
        g = clamp(result[1]);
        b = clamp(result[2]);
      }

      pixels[i] = r;
      pixels[i + 1] = g;
      pixels[i + 2] = b;
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
  } catch (error) {
    console.warn("Pixel processing failed:", error);
    return canvas;
  }
};

// ========================================
// ADJUSTMENT EFFECTS
// ========================================


// ========================================
// ADJUSTMENT EFFECTS
// ========================================

const normalizeAdjustments = (adjustments) => {
  // Normal format used by Editor.jsx.
  if (
    adjustments &&
    typeof adjustments === "object" &&
    !Array.isArray(adjustments)
  ) {
    return adjustments;
  }

  // Empty arrays can occur when older crop logic resets adjustments.
  if (Array.isArray(adjustments) && adjustments.length === 0) {
    return {};
  }

  // Invalid or unsupported data should not break rendering.
  return {};
};

const createAdjustmentEffects = (adjustments) => {
  const normalized = normalizeAdjustments(adjustments);

  const exposure = getAdjustmentValue(normalized.exposure);
  const brightness = getAdjustmentValue(normalized.brightness);
  const contrast = getAdjustmentValue(normalized.contrast);
  const saturation = getAdjustmentValue(normalized.saturation);

  const effects = [];

  if (exposure !== 0) {
    effects.push({
      type: "exposure-gamma",
      settings: {
        exposure,
        gamma: 1
      }
    });
  }

  if (brightness !== 0) {
    effects.push({
      type: "brightness-contrast",
      settings: {
        brightness,
        contrast: 0
      }
    });
  }

  if (contrast !== 0) {
    effects.push({
      type: "brightness-contrast",
      settings: {
        brightness: 0,
        contrast
      }
    });
  }

  if (saturation !== 0) {
    effects.push({
      type: "saturation-vibrance",
      settings: {
        saturation,
        vibrance: 0
      }
    });
  }

  return effects;
};


// ========================================
// RUN NON-PIXEL EFFECTS
// ========================================

const runEffect = (canvas, effect) => {
  switch (effect.type) {
    case "dark-glow":
    case "light-glow":
      return applyGlowEffect(canvas, effect);

    case "soft-glow":
      return applySoftGlow(canvas, effect);

    case "long-shadow":
      return applyLongShadow(canvas, effect);

    case "radial-shadow":
      return applyRadialShadow(canvas, effect);

    case "bump-map":
      return applyBumpMap(canvas, effect);

    case "rays":
      return applyRays(canvas, effect);

    case "four-color-gradient":
      return applyFourColorGradient(canvas, effect);

    case "gradient-overlay":
      return applyGradientOverlay(canvas, effect);

    case "linear-gradient":
      return applyLinearGradient(canvas, effect);

    case "radial-gradient":
      return applyRadialGradient(canvas, effect);

    case "gaussian-blur":
      return applyGaussianBlur(canvas, effect);

    case "motion-blur":
      return applyMotionBlur(canvas, effect);

    case "radial-blur":
      return applyRadialBlur(canvas, effect);

    case "lens-blur":
      return applyLensBlur(canvas, effect);

    case "zoom-blur":
      return applyZoomBlur(canvas, effect);

    case "edge-detect":
      return applyEdgeDetect(canvas, effect);

    case "find-edges":
      return applyFindEdges(canvas, effect);

    case "emboss":
      return applyEmboss(canvas, effect);

    case "outline":
      return applyOutline(canvas, effect);

    case "sketch":
      return applySketch(canvas, effect);

    case "cartoon":
      return applyCartoon(canvas, effect);

    case "halftone":
      return applyHalftone(canvas, effect);

    case "oil-paint":
      return applyOilPaint(canvas, effect);

    case "rgb-split":
      return applyRGBSplit(canvas, effect);

    case "chromatic-aberration":
      return applyChromaticAberration(canvas, effect);

    case "wave":
      return applyWave(canvas, effect);

    case "twirl":
      return applyTwirl(canvas, effect);

    case "ripple":
      return applyRipple(canvas, effect);

    case "pixelate":
      return applyPixelate(canvas, effect);

    case "add-noise":
      return applyAddNoise(canvas, effect);

    case "film-grain":
      return applyFilmGrain(canvas, effect);

    case "noise-reduction":
      return applyNoiseReduction(canvas, effect);

    case "film":
      return applyFilmEffect(canvas, effect);

    case "vhs":
      return applyVHSEffect(canvas, effect);

    default:
      return canvas;
  }
};

// ========================================
// MAIN EFFECT RENDERER
// ========================================

export const renderLayerWithEffects = (
  image,
  effects = [],
  adjustments = {},
  options = {}
) => {
  try {
    const dimensions = getImageDimensions(image);

    if (!dimensions) {
      return null;
    }

    const {
      width: originalWidth,
      height: originalHeight
    } = dimensions;

    // ====================================
    // PREVIEW RESOLUTION
    // ====================================

    const preview = options?.preview === true;

    const requestedMaxDimension = Number(
      options?.maxDimension
    );

    const maxDimension =
      Number.isFinite(requestedMaxDimension) &&
      requestedMaxDimension >= 100
        ? Math.floor(requestedMaxDimension)
        : 800;

    let scale = 1;

    if (preview) {
      scale = Math.min(
        1,
        maxDimension / Math.max(
          originalWidth,
          originalHeight
        )
      );
    }

    const imageWidth = Math.max(
      1,
      Math.round(originalWidth * scale)
    );

    const imageHeight = Math.max(
      1,
      Math.round(originalHeight * scale)
    );

    // ====================================
    // CREATE WORKING CANVAS
    // ====================================

    let canvas = createCanvas(
      imageWidth,
      imageHeight
    );

    if (!isValidCanvas(canvas)) {
      return null;
    }

    const context = canvas.getContext("2d", {
      willReadFrequently: true
    });

    if (!context) {
      return null;
    }

    context.drawImage(
      image,
      0,
      0,
      imageWidth,
      imageHeight
    );

    // ====================================
    // VALIDATE ENABLED EFFECTS
    // ====================================

    const activeEffects = Array.isArray(effects)
      ? effects.filter(
          (effect) =>
            effect &&
            typeof effect === "object" &&
            !Array.isArray(effect) &&
            effect.enabled === true &&
            typeof effect.type === "string"
        )
      : [];

    // ====================================
    // COMBINE ADJUSTMENTS AND PIXEL EFFECTS
    // ====================================

    const adjustmentEffects =
      createAdjustmentEffects(adjustments);

    const initialPixelEffects = [
      ...adjustmentEffects
    ];

    let effectIndex = 0;

    while (
      effectIndex < activeEffects.length &&
      isPixelEffect(activeEffects[effectIndex])
    ) {
      initialPixelEffects.push(
        activeEffects[effectIndex]
      );

      effectIndex++;
    }

    if (initialPixelEffects.length > 0) {
      canvas = applyPixelEffects(
        canvas,
        initialPixelEffects
      );
    }

    // ====================================
    // PROCESS REMAINING EFFECTS IN ORDER
    // ====================================

    while (effectIndex < activeEffects.length) {
      const effect = activeEffects[effectIndex];

      // Combine consecutive pixel effects.
      if (isPixelEffect(effect)) {
        const pixelEffectBatch = [];

        while (
          effectIndex < activeEffects.length &&
          isPixelEffect(activeEffects[effectIndex])
        ) {
          pixelEffectBatch.push(
            activeEffects[effectIndex]
          );

          effectIndex++;
        }

        canvas = applyPixelEffects(
          canvas,
          pixelEffectBatch
        );

        continue;
      }

      const previousCanvas = canvas;

      try {
        const result = runEffect(canvas, effect);

        if (isValidCanvas(result)) {
          canvas = result;
        } else {
          console.warn(
            "Effect returned an invalid canvas. Skipping:",
            effect.type
          );

          canvas = previousCanvas;
        }
      } catch (error) {
        console.warn(
          "Individual effect failed. Skipping:",
          effect.type,
          error
        );

        canvas = previousCanvas;
      }

      effectIndex++;
    }

    // ====================================
    // FINAL VALIDATION
    // ====================================

    if (!isValidCanvas(canvas)) {
      return null;
    }

    return canvas;
  } catch (error) {
    console.error(
      "Image effect rendering failed:",
      error
    );

    return null;
  }
};
