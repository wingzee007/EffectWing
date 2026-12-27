
import {
  clamp,
  getHSL,
  getRGB,
  hexToRGB,
  mixColors
} from "./helpers";

// ========================================
// COLOR CACHE
// ========================================

// Cache parsed colors by settings object.
// Prepared effects reuse the same settings object for every pixel.
const colorCache = new WeakMap();

const getCachedColor = (settings, key, fallback) => {
  let cache = colorCache.get(settings);

  if (!cache) {
    cache = new Map();
    colorCache.set(settings, cache);
  }

  if (cache.has(key)) {
    return cache.get(key);
  }

  const color = hexToRGB(settings[key] || fallback);

  cache.set(key, color);

  return color;
};

const getCachedGradientColor = (settings, key, fallback) => {
  return getCachedColor(settings, key, fallback);
};

// ========================================
// PIXEL PROCESSOR
// ========================================

const processPixelUnsafe = (r, g, b, effect) => {
  const settings =
    effect.settings &&
    typeof effect.settings === "object" &&
    !Array.isArray(effect.settings)
      ? effect.settings
      : {};

  switch (effect.type) {

    case "brightness-contrast": {
      const brightness = clamp(
        Number(settings.brightness) || 0,
        -100,
        100
      );

      const contrast = clamp(
        Number(settings.contrast) || 0,
        -100,
        100
      );

      const offset = brightness * 2.55;
      const c = contrast * 2.55;

      const factor =
        (259 * (c + 255)) / (255 * (259 - c));

      return [
        factor * (r - 128) + 128 + offset,
        factor * (g - 128) + 128 + offset,
        factor * (b - 128) + 128 + offset
      ];
    }

    case "exposure-gamma": {
      const exposure = Number(settings.exposure || 0);
      const gamma = Math.max(0.1, Number(settings.gamma || 1));

      const exposureFactor = Math.pow(2, exposure / 25);

      const gammaCorrect = (channel) => {
        const normalized = clamp(
          channel * exposureFactor
        ) / 255;

        return Math.pow(normalized, 1 / gamma) * 255;
      };

      return [
        gammaCorrect(r),
        gammaCorrect(g),
        gammaCorrect(b)
      ];
    }

    case "color-tune": {
      const [h, s, l] = getHSL(r, g, b);

      const hue = Number(settings.hue || 0);
      const saturation = Number(settings.saturation || 0);
      const lightness = Number(settings.lightness || 0);

      const newHue = ((h + hue / 360) % 1 + 1) % 1;

      const newSaturation = clamp(
        s * (1 + saturation / 100),
        0,
        1
      );

      const newLightness = clamp(
        l + lightness / 200,
        0,
        1
      );

      return getRGB(newHue, newSaturation, newLightness);
    }

    case "hue-shift": {
      const hueShift = Number(settings.hue ?? 0);

      const [h, s, l] = getHSL(r, g, b);

      const newHue = (
        (h + (Number.isFinite(hueShift) ? hueShift : 0) / 360) % 1 + 1
      ) % 1;

      return getRGB(newHue, s, l);
    }

    case "saturation-vibrance": {
      const [h, s, l] = getHSL(r, g, b);

      const saturation = Number(settings.saturation || 0);
      const vibrance = Number(settings.vibrance || 0);

      const newSaturation = clamp(
        s * (1 + saturation / 100) +
        (1 - s) * (vibrance / 100) * 0.5,
        0,
        1
      );

      return getRGB(h, newSaturation, l);
    }

    case "invert": {
      const amount = clamp(
        Number(settings.amount ?? 100),
        0,
        100
      ) / 100;

      return [
        r + (255 - 2 * r) * amount,
        g + (255 - 2 * g) * amount,
        b + (255 - 2 * b) * amount
      ];
    }

    case "grayscale": {
      const amount = clamp(
        Number(settings.amount ?? 100),
        0,
        100
      ) / 100;

      const gray =
        0.299 * r +
        0.587 * g +
        0.114 * b;

      return [
        r + (gray - r) * amount,
        g + (gray - g) * amount,
        b + (gray - b) * amount
      ];
    }

    case "monochrome": {
      const amount = clamp(
        Number(settings.amount ?? 100),
        0,
        100
      ) / 100;

      const [toneR, toneG, toneB] = getCachedColor(
        settings,
        "color",
        "#000000"
      );

      const luminance =
        (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const targetR = toneR * luminance;
      const targetG = toneG * luminance;
      const targetB = toneB * luminance;

      return [
        r + (targetR - r) * amount,
        g + (targetG - g) * amount,
        b + (targetB - b) * amount
      ];
    }

    case "duotone": {
      const shadowColor = getCachedColor(
        settings,
        "shadowColor",
        "#182c8c"
      );

      const highlightColor = getCachedColor(
        settings,
        "highlightColor",
        "#ffcf40"
      );

      const luminance =
        (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      return mixColors(
        shadowColor,
        highlightColor,
        luminance
      );
    }

    case "color-balance": {
      const cyanRed = Number(settings.cyanRed ?? 0);
      const magentaGreen = Number(settings.magentaGreen ?? 0);
      const yellowBlue = Number(settings.yellowBlue ?? 0);

      return [
        r + cyanRed * 1.2,
        g + magentaGreen * 1.2,
        b + yellowBlue * 1.2
      ];
    }

    case "color-temperature": {
      const temperature = Number(settings.temperature ?? 0);
      const tint = Number(settings.tint ?? 0);

      return [
        r + temperature * 1.2 + tint * 0.6,
        g - tint * 1.2,
        b - temperature * 1.2 + tint * 0.6
      ];
    }

    case "colorize": {
      const amount = clamp(
        Number(settings.amount ?? 50),
        0,
        100
      ) / 100;

      const [colorR, colorG, colorB] = getCachedColor(
        settings,
        "color",
        "#39b86b"
      );

      const gray =
        0.299 * r +
        0.587 * g +
        0.114 * b;

      return [
        r + (colorR * gray / 255 - r) * amount,
        g + (colorG * gray / 255 - g) * amount,
        b + (colorB * gray / 255 - b) * amount
      ];
    }

    case "highlights-shadows": {
      const highlights = Number(settings.highlights ?? 0);
      const shadows = Number(settings.shadows ?? 0);

      const luminance =
        (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const highlightWeight = luminance * luminance;
      const shadowWeight = (1 - luminance) * (1 - luminance);

      const adjustment =
        highlights * highlightWeight * 1.5 +
        shadows * shadowWeight * 1.5;

      return [
        r + adjustment,
        g + adjustment,
        b + adjustment
      ];
    }

    case "posterize": {
      const rawLevels = Number(settings.levels ?? 4);

      const levels = clamp(
        Number.isFinite(rawLevels) ? Math.round(rawLevels) : 4,
        2,
        256
      );

      const posterizeChannel = (channel) => {
        const normalized = channel / 255;

        const quantized = Math.round(
          normalized * (levels - 1)
        );

        return quantized / (levels - 1) * 255;
      };

      return [
        posterizeChannel(r),
        posterizeChannel(g),
        posterizeChannel(b)
      ];
    }

    case "gradient-map": {
      const color1 = getCachedGradientColor(
        settings,
        "color1",
        "#000000"
      );

      const color2 = getCachedGradientColor(
        settings,
        "color2",
        "#ffffff"
      );

      const opacity = clamp(
        Number(settings.opacity ?? 100),
        0,
        100
      ) / 100;

      const luminance =
        (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const mapped = mixColors(
        color1,
        color2,
        luminance
      );

      return [
        r + (mapped[0] - r) * opacity,
        g + (mapped[1] - g) * opacity,
        b + (mapped[2] - b) * opacity
      ];
    }

    case "palette-map": {
      const color1 = getCachedGradientColor(
        settings,
        "color1",
        "#000000"
      );

      const color2 = getCachedGradientColor(
        settings,
        "color2",
        "#39b86b"
      );

      const color3 = getCachedGradientColor(
        settings,
        "color3",
        "#ffffff"
      );

      const luminance =
        (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      return luminance < 0.5
        ? mixColors(color1, color2, luminance * 2)
        : mixColors(color2, color3, (luminance - 0.5) * 2);
    }

    case "spectral-map": {
      const color1 = getCachedGradientColor(
        settings,
        "color1",
        "#182c8c"
      );

      const color2 = getCachedGradientColor(
        settings,
        "color2",
        "#39b86b"
      );

      const color3 = getCachedGradientColor(
        settings,
        "color3",
        "#ffcf40"
      );

      const luminance =
        (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      return luminance < 0.5
        ? mixColors(color1, color2, luminance * 2)
        : mixColors(color2, color3, (luminance - 0.5) * 2);
    }

    case "hot-color": {
      const intensity = clamp(
        Number(settings.intensity ?? 50),
        0,
        100
      ) / 100;

      const temperature = clamp(
        Number(settings.temperature ?? 50),
        0,
        100
      );

      const warmth = (temperature - 50) / 50;
      const amount = intensity * Math.abs(warmth);

      const target = warmth >= 0
        ? [255, 170, 90]
        : [90, 170, 255];

      return [
        r + (target[0] - r) * amount,
        g + (target[1] - g) * amount,
        b + (target[2] - b) * amount
      ];
    }

    case "replace-color": {
      const source = getCachedColor(
        settings,
        "sourceColor",
        "#ff0000"
      );

      const target = getCachedColor(
        settings,
        "targetColor",
        "#39b86b"
      );

      const tolerance = clamp(
        Number(settings.tolerance ?? 20),
        0,
        100
      );

      const distance = Math.sqrt(
        (r - source[0]) ** 2 +
        (g - source[1]) ** 2 +
        (b - source[2]) ** 2
      );

      const threshold = tolerance * 4.42;

      if (distance <= threshold) {
        const amount = 1 - distance / Math.max(threshold, 1);

        return [
          r + (target[0] - r) * amount,
          g + (target[1] - g) * amount,
          b + (target[2] - b) * amount
        ];
      }

      return [r, g, b];
    }

    case "solid-color": {
      const color = getCachedColor(
        settings,
        "color",
        "#39b86b"
      );

      const opacity = clamp(
        Number(settings.opacity ?? 50),
        0,
        100
      ) / 100;

      return [
        r + (color[0] - r) * opacity,
        g + (color[1] - g) * opacity,
        b + (color[2] - b) * opacity
      ];
    }

    case "spot-color": {
      const target = getCachedColor(
        settings,
        "color",
        "#39b86b"
      );

      const saturation = clamp(
        Number(settings.saturation ?? 100),
        0,
        100
      ) / 100;

      const tolerance = clamp(
        Number(settings.tolerance ?? 30),
        0,
        100
      );

      const distance = Math.sqrt(
        (r - target[0]) ** 2 +
        (g - target[1]) ** 2 +
        (b - target[2]) ** 2
      );

      const threshold = tolerance * 4.42;

      if (distance <= threshold) {
        const amount = 1 - distance / Math.max(threshold, 1);

        const [h, s, l] = getHSL(r, g, b);

        const newSaturation = clamp(
          s + (1 - s) * saturation * amount,
          0,
          1
        );

        return getRGB(h, newSaturation, l);
      }

      return [r, g, b];
    }

    case "threshold": {
      const level = clamp(
        Number(settings.level ?? 128),
        0,
        255
      );

      const luminance =
        0.299 * r +
        0.587 * g +
        0.114 * b;

      const value = luminance >= level ? 255 : 0;

      return [value, value, value];
    }

    case "vintage": {
      const intensity = clamp(
        Number(settings.intensity ?? 60),
        0,
        100
      ) / 100;

      const fade = clamp(
        Number(settings.fade ?? 20),
        0,
        100
      ) / 100;

      const warmth = clamp(
        Number(settings.warmth ?? 30),
        -100,
        100
      );

      const warmR = r + warmth * 0.45;
      const warmG = g + warmth * 0.12;
      const warmB = b - warmth * 0.35;

      const fadeR = warmR + (128 - warmR) * fade;
      const fadeG = warmG + (128 - warmG) * fade;
      const fadeB = warmB + (128 - warmB) * fade;

      return [
        r + (fadeR - r) * intensity,
        g + (fadeG - g) * intensity,
        b + (fadeB - b) * intensity
      ];
    }

    default:
      return [r, g, b];
  }
};

// ========================================
// SAFE PUBLIC PIXEL PROCESSOR
// ========================================

export const processPixel = (r, g, b, effect) => {
  const original = [
    clamp(Number.isFinite(r) ? r : 0),
    clamp(Number.isFinite(g) ? g : 0),
    clamp(Number.isFinite(b) ? b : 0)
  ];

  if (
    !effect ||
    typeof effect !== "object" ||
    Array.isArray(effect) ||
    typeof effect.type !== "string"
  ) {
    return original;
  }

  const safeEffect = {
    ...effect,
    settings:
      effect.settings &&
      typeof effect.settings === "object" &&
      !Array.isArray(effect.settings)
        ? effect.settings
        : {}
  };

  try {
    const result = processPixelUnsafe(
      original[0],
      original[1],
      original[2],
      safeEffect
    );

    if (
      !Array.isArray(result) ||
      result.length < 3 ||
      !Number.isFinite(result[0]) ||
      !Number.isFinite(result[1]) ||
      !Number.isFinite(result[2])
    ) {
      return original;
    }

    return [
      clamp(result[0]),
      clamp(result[1]),
      clamp(result[2])
    ];
  } catch {
    return original;
  }
};

// ========================================
// PREPARE EFFECTS ONCE PER RENDER
// ========================================

export const preparePixelEffects = (effects) => {
  if (!Array.isArray(effects)) {
    return [];
  }

  return effects
    .filter(
      (effect) =>
        effect &&
        typeof effect === "object" &&
        !Array.isArray(effect) &&
        typeof effect.type === "string"
    )
    .map((effect) => ({
      ...effect,
      settings:
        effect.settings &&
        typeof effect.settings === "object" &&
        !Array.isArray(effect.settings)
          ? { ...effect.settings }
          : {}
    }));
};

// ========================================
// FAST PREPARED PIXEL PROCESSOR
// ========================================

export const processPreparedPixel = (r, g, b, effect) => {
  try {
    const result = processPixelUnsafe(r, g, b, effect);

    if (
      !Array.isArray(result) ||
      result.length < 3 ||
      !Number.isFinite(result[0]) ||
      !Number.isFinite(result[1]) ||
      !Number.isFinite(result[2])
    ) {
      return [r, g, b];
    }

    return result;
  } catch {
    return [r, g, b];
  }
};
