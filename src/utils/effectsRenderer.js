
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
// CONSTANTS
// ========================================

const DEFAULT_MAX_PREVIEW_DIMENSION = 800;
const MIN_PREVIEW_DIMENSION = 100;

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
// EFFECT VALIDATION
// ========================================

const isPixelEffect = (effect) => {
  return Boolean(
    effect &&
    typeof effect === "object" &&
    !Array.isArray(effect) &&
    PIXEL_EFFECT_TYPES.has(effect.type)
  );
};

const getActiveEffects = (effects) => {
  if (!Array.isArray(effects)) {
    return [];
  }

  const activeEffects = [];

  for (let i = 0; i < effects.length; i++) {
    const effect = effects[i];

    if (
      effect &&
      typeof effect === "object" &&
      !Array.isArray(effect) &&
      effect.enabled === true &&
      typeof effect.type === "string"
    ) {
      activeEffects.push(effect);
    }
  }

  return activeEffects;
};

// ========================================
// ADJUSTMENT VALIDATION
// ========================================

const getAdjustmentValue = (value) => {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
};

const normalizeAdjustments = (adjustments) => {
  if (
    adjustments &&
    typeof adjustments === "object" &&
    !Array.isArray(adjustments)
  ) {
    return adjustments;
  }

  return {};
};

// ========================================
// CREATE ADJUSTMENT EFFECTS
// ========================================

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

  // Keep brightness and contrast separate
  // to preserve their original processing order.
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
// PIXEL EFFECT PROCESSING
// ========================================

const applyPixelEffects = (canvas, effects) => {
  if (
    !isValidCanvas(canvas) ||
    !Array.isArray(effects) ||
    effects.length === 0
  ) {
    return canvas;
  }

  let preparedEffects;

  try {
    preparedEffects = preparePixelEffects(effects);
  } catch (error) {
    console.warn("Unable to prepare pixel effects:", error);
    return canvas;
  }

  if (
    !Array.isArray(preparedEffects) ||
    preparedEffects.length === 0
  ) {
    return canvas;
  }

  try {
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

    // One reusable buffer for the entire render.
    const output = new Float64Array(3);

    const effectCount = preparedEffects.length;

    for (let i = 0; i < pixels.length; i += 4) {
      let r = pixels[i];
      let g = pixels[i + 1];
      let b = pixels[i + 2];

      for (let j = 0; j < effectCount; j++) {
        processPreparedPixel(
          r,
          g,
          b,
          preparedEffects[j],
          output
        );

        const nextR = output[0];
        const nextG = output[1];
        const nextB = output[2];

        // Ignore invalid output without corrupting
        // the previous valid pixel values.
        if (
          !Number.isFinite(nextR) ||
          !Number.isFinite(nextG) ||
          !Number.isFinite(nextB)
        ) {
          continue;
        }

        r = clamp(nextR);
        g = clamp(nextG);
        b = clamp(nextB);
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
// NON-PIXEL EFFECT DISPATCHER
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
// PROCESS CONSECUTIVE PIXEL EFFECTS
// ========================================

const processPixelEffectBatch = (
  canvas,
  effects,
  startIndex
) => {
  const batch = [];

  let index = startIndex;

  while (
    index < effects.length &&
    isPixelEffect(effects[index])
  ) {
    batch.push(effects[index]);
    index++;
  }

  return {
    canvas: batch.length > 0
      ? applyPixelEffects(canvas, batch)
      : canvas,
    nextIndex: index
  };
};

// ========================================
// PREVIEW DIMENSIONS
// ========================================

const getRenderDimensions = (
  originalWidth,
  originalHeight,
  options
) => {
  const preview = options?.preview === true;

  if (!preview) {
    return {
      width: originalWidth,
      height: originalHeight
    };
  }

  const requestedMaxDimension = Number(
    options?.maxDimension
  );

  const maxDimension =
    Number.isFinite(requestedMaxDimension) &&
    requestedMaxDimension >= MIN_PREVIEW_DIMENSION
      ? Math.floor(requestedMaxDimension)
      : DEFAULT_MAX_PREVIEW_DIMENSION;

  const scale = Math.min(
    1,
    maxDimension / Math.max(
      originalWidth,
      originalHeight
    )
  );

  return {
    width: Math.max(
      1,
      Math.round(originalWidth * scale)
    ),
    height: Math.max(
      1,
      Math.round(originalHeight * scale)
    )
  };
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
    // ====================================
    // VALIDATE SOURCE IMAGE
    // ====================================

    const dimensions = getImageDimensions(image);

    if (!dimensions) {
      return null;
    }

    const {
      width: originalWidth,
      height: originalHeight
    } = dimensions;

    // ====================================
    // CALCULATE RENDER DIMENSIONS
    // ====================================

    const {
      width: imageWidth,
      height: imageHeight
    } = getRenderDimensions(
      originalWidth,
      originalHeight,
      options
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
    // PREPARE ACTIVE EFFECTS
    // ====================================

    const activeEffects = getActiveEffects(effects);

    // ====================================
    // APPLY ADJUSTMENTS
    // ====================================

    const adjustmentEffects =
      createAdjustmentEffects(adjustments);

    if (adjustmentEffects.length > 0) {
      canvas = applyPixelEffects(
        canvas,
        adjustmentEffects
      );
    }

    // ====================================
    // APPLY USER EFFECTS IN ORDER
    // ====================================

    let effectIndex = 0;

    while (effectIndex < activeEffects.length) {
      const effect = activeEffects[effectIndex];

      // Consecutive pixel effects can share
      // a single ImageData read/write pass.
      if (isPixelEffect(effect)) {
        const result = processPixelEffectBatch(
          canvas,
          activeEffects,
          effectIndex
        );

        canvas = result.canvas;
        effectIndex = result.nextIndex;

        continue;
      }

      // Non-pixel effects remain in their
      // original position in the effect stack.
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

    return isValidCanvas(canvas)
      ? canvas
      : null;

  } catch (error) {
    console.error(
      "Image effect rendering failed:",
      error
    );

    return null;
  }
};
