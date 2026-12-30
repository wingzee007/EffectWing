
import { clamp, hexToRGB } from "./helpers";

// ========================================
// COLOR CACHE
// ========================================

const colorCache = new WeakMap();

const getCachedColor = (settings, key, fallback) => {
  let cache = colorCache.get(settings);

  if (!cache) {
    cache = new Map();
    colorCache.set(settings, cache);
  }

  if (!cache.has(key)) {
    cache.set(key, hexToRGB(settings[key] || fallback));
  }

  return cache.get(key);
};

const prepareColor = (settings, key, fallback) => {
  const color = getCachedColor(settings, key, fallback);

  return {
    r: color[0],
    g: color[1],
    b: color[2]
  };
};

// ========================================
// SETTINGS HELPERS
// ========================================

const numberSetting = (settings, key, fallback = 0) => {
  const value = Number(settings[key] ?? fallback);
  return Number.isFinite(value) ? value : fallback;
};



// ========================================
// COLOR CONVERSION
// ========================================

const rgbToHsl = (r, g, b) => {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));

    switch (max) {
      case r:
        h = ((g - b) / delta) % 6;
        break;
      case g:
        h = (b - r) / delta + 2;
        break;
      default:
        h = (r - g) / delta + 4;
    }

    h *= 60;

    if (h < 0) h += 360;
  }

  return {
    h,
    s: s * 100,
    l: l * 100
  };
};

const hueToRGB = (p, q, t) => {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;

  if (t < 1 / 6) return p + (q - p) * 6 * t;
  if (t < 1 / 2) return q;
  if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;

  return p;
};

const hslToRGBInto = (h, s, l, output) => {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;

  if (s === 0) {
    const gray = l * 255;

    output[0] = gray;
    output[1] = gray;
    output[2] = gray;

    return output;
  }

  const q =
    l < 0.5
      ? l * (1 + s)
      : l + s - l * s;

  const p = 2 * l - q;
  const hk = h / 360;

  output[0] = hueToRGB(p, q, hk + 1 / 3) * 255;
  output[1] = hueToRGB(p, q, hk) * 255;
  output[2] = hueToRGB(p, q, hk - 1 / 3) * 255;

  return output;
};

// ========================================
// PREPARE EFFECT
// ========================================

const prepareEffect = (effect) => {
  const settings = {
    ...(effect.settings || {})
  };

  const prepared = {
    type: effect.type,
    settings
  };

  switch (effect.type) {
    case "brightness-contrast":
      prepared.brightness = numberSetting(settings, "brightness", 0);
      prepared.contrast = numberSetting(settings, "contrast", 0);
      break;

    case "exposure-gamma": {
        const sliderValue = numberSetting(settings, "exposure", 0);

        // Convert -100 to +100 into -2 to +2 exposure stops.
        prepared.exposure = clamp(sliderValue / 50, -2, 2);

        prepared.gamma = Math.max(
          0.1,
          numberSetting(settings, "gamma", 1)
        );

        break;
      } 
    case "color-tune":
      prepared.hue = numberSetting(settings, "hue", 0);
      prepared.saturation = numberSetting(settings, "saturation", 0);
      prepared.lightness = numberSetting(settings, "lightness", 0);
      break;

    case "hue-shift":
      prepared.hue = numberSetting(settings, "hue", 0);
      break;

    case "saturation-vibrance":
      prepared.saturation = numberSetting(settings, "saturation", 0);
      prepared.vibrance = numberSetting(settings, "vibrance", 0);
      break;

    case "invert":
    case "grayscale":
    case "monochrome":
    case "threshold":
      break;

    case "duotone":
      prepared.shadowColor = prepareColor(
        settings,
        "shadowColor",
        "#1b1b3a"
      );
      prepared.highlightColor = prepareColor(
        settings,
        "highlightColor",
        "#f5d76e"
      );
      break;

    case "color-balance":
      prepared.red = numberSetting(settings, "red", 0);
      prepared.green = numberSetting(settings, "green", 0);
      prepared.blue = numberSetting(settings, "blue", 0);
      break;

    case "color-temperature":
      prepared.temperature = numberSetting(settings, "temperature", 0);
      break;

    case "colorize":
      prepared.color = prepareColor(
        settings,
        "color",
        "#ff6600"
      );
      prepared.amount = numberSetting(settings, "amount", 50) / 100;
      break;

    case "highlights-shadows":
      prepared.highlights = numberSetting(settings, "highlights", 0);
      prepared.shadows = numberSetting(settings, "shadows", 0);
      break;

    case "posterize":
      prepared.levels = Math.max(
        2,
        Math.round(numberSetting(settings, "levels", 4))
      );
      break;

    case "gradient-map":
    case "palette-map":
      prepared.shadowColor = prepareColor(
        settings,
        "shadowColor",
        "#000000"
      );
      prepared.midColor = prepareColor(
        settings,
        "midColor",
        "#808080"
      );
      prepared.highlightColor = prepareColor(
        settings,
        "highlightColor",
        "#ffffff"
      );
      break;

    case "spectral-map":
      prepared.shadowColor = prepareColor(
        settings,
        "shadowColor",
        "#240046"
      );
      prepared.midColor = prepareColor(
        settings,
        "midColor",
        "#ff8500"
      );
      prepared.highlightColor = prepareColor(
        settings,
        "highlightColor",
        "#ffff00"
      );
      break;

    case "hot-color":
      prepared.color = prepareColor(
        settings,
        "color",
        "#ff3300"
      );
      prepared.threshold = numberSetting(settings, "threshold", 128);
      break;

    case "replace-color":
      prepared.targetColor = prepareColor(
        settings,
        "targetColor",
        "#ff0000"
      );
      prepared.replacementColor = prepareColor(
        settings,
        "replacementColor",
        "#0000ff"
      );
      prepared.tolerance = numberSetting(settings, "tolerance", 30);
      break;

    case "solid-color":
      prepared.color = prepareColor(
        settings,
        "color",
        "#ff6600"
      );
      prepared.amount = numberSetting(settings, "amount", 50) / 100;
      break;

    case "spot-color":
      prepared.targetColor = prepareColor(
        settings,
        "targetColor",
        "#ff0000"
      );
      prepared.tolerance = numberSetting(settings, "tolerance", 30);
      break;

    case "vintage":
      prepared.amount = numberSetting(settings, "amount", 50) / 100;
      break;
  }

  return prepared;
};

// ========================================
// PIXEL PROCESSING - NO PER-PIXEL ARRAYS
// ========================================

const processPreparedPixelInto = (r, g, b, effect, output) => {
  const settings = effect.settings;

  switch (effect.type) {
    case "brightness-contrast": {
      const brightness = effect.brightness;
      const contrast = effect.contrast;

      const factor =
        (259 * (contrast + 255)) /
        (255 * (259 - contrast));

      output[0] = factor * (r - 128) + 128 + brightness;
      output[1] = factor * (g - 128) + 128 + brightness;
      output[2] = factor * (b - 128) + 128 + brightness;
      break;
    }

    case "exposure-gamma": {
      const exposure = effect.exposure;
      const gamma = effect.gamma;
      const multiplier = Math.pow(2, exposure);

      output[0] = Math.pow(clamp((r / 255) * multiplier, 0, 1), 1 / gamma) * 255;
      output[1] = Math.pow(clamp((g / 255) * multiplier, 0, 1), 1 / gamma) * 255;
      output[2] = Math.pow(clamp((b / 255) * multiplier, 0, 1), 1 / gamma) * 255;
      break;
    }

    case "color-tune": {
      const hsl = rgbToHsl(r, g, b);

      hslToRGBInto(
        hsl.h + effect.hue,
        hsl.s + effect.saturation,
        hsl.l + effect.lightness,
        output
      );
      break;
    }

    case "hue-shift": {
      const hsl = rgbToHsl(r, g, b);

      hslToRGBInto(
        hsl.h + effect.hue,
        hsl.s,
        hsl.l,
        output
      );
      break;
    }

    case "saturation-vibrance": {
      const hsl = rgbToHsl(r, g, b);

      const vibranceFactor =
        1 + effect.vibrance / 100 * (1 - hsl.s / 100);

      hslToRGBInto(
        hsl.h,
        hsl.s * (1 + effect.saturation / 100) * vibranceFactor,
        hsl.l,
        output
      );
      break;
    }

    case "invert":
      output[0] = 255 - r;
      output[1] = 255 - g;
      output[2] = 255 - b;
      break;

    case "grayscale": {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;

      output[0] = gray;
      output[1] = gray;
      output[2] = gray;
      break;
    }

    case "monochrome": {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;

      const color = gray < 128
        ? effect.shadowColor
        : effect.highlightColor;

      output[0] = color.r;
      output[1] = color.g;
      output[2] = color.b;
      break;
    }

    case "duotone": {
      const gray = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const shadow = effect.shadowColor;
      const highlight = effect.highlightColor;

      output[0] = shadow.r + (highlight.r - shadow.r) * gray;
      output[1] = shadow.g + (highlight.g - shadow.g) * gray;
      output[2] = shadow.b + (highlight.b - shadow.b) * gray;
      break;
    }

    case "color-balance":
      output[0] = r + effect.red;
      output[1] = g + effect.green;
      output[2] = b + effect.blue;
      break;

    case "color-temperature": {
      const temperature = effect.temperature;

      output[0] = r + temperature;
      output[1] = g + temperature * 0.15;
      output[2] = b - temperature;
      break;
    }

    case "colorize": {
      const color = effect.color;
      const amount = effect.amount;

      output[0] = r * (1 - amount) + color.r * amount;
      output[1] = g * (1 - amount) + color.g * amount;
      output[2] = b * (1 - amount) + color.b * amount;
      break;
    }

    case "highlights-shadows": {
      const luminance = (r + g + b) / 3;

      const shadowFactor = (1 - luminance / 255) * effect.shadows;
      const highlightFactor = (luminance / 255) * effect.highlights;

      output[0] = r + shadowFactor + highlightFactor;
      output[1] = g + shadowFactor + highlightFactor;
      output[2] = b + shadowFactor + highlightFactor;
      break;
    }

    case "posterize": {
      const levels = effect.levels;
      const step = 255 / (levels - 1);

      output[0] = Math.round(r / step) * step;
      output[1] = Math.round(g / step) * step;
      output[2] = Math.round(b / step) * step;
      break;
    }

    case "gradient-map":
    case "palette-map":
    case "spectral-map": {
      const gray = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      const shadow = effect.shadowColor;
      const mid = effect.midColor;
      const highlight = effect.highlightColor;

      let start;
      let end;
      let amount;

      if (gray < 0.5) {
        start = shadow;
        end = mid;
        amount = gray * 2;
      } else {
        start = mid;
        end = highlight;
        amount = (gray - 0.5) * 2;
      }

      output[0] = start.r + (end.r - start.r) * amount;
      output[1] = start.g + (end.g - start.g) * amount;
      output[2] = start.b + (end.b - start.b) * amount;
      break;
    }

    case "hot-color": {
      const gray = (r + g + b) / 3;

      if (gray >= effect.threshold) {
        output[0] = effect.color.r;
        output[1] = effect.color.g;
        output[2] = effect.color.b;
      } else {
        output[0] = r;
        output[1] = g;
        output[2] = b;
      }
      break;
    }

    case "replace-color": {
      const target = effect.targetColor;
      const replacement = effect.replacementColor;

      const dr = r - target.r;
      const dg = g - target.g;
      const db = b - target.b;

      const distance = Math.sqrt(dr * dr + dg * dg + db * db);

      if (distance <= effect.tolerance) {
        output[0] = replacement.r;
        output[1] = replacement.g;
        output[2] = replacement.b;
      } else {
        output[0] = r;
        output[1] = g;
        output[2] = b;
      }
      break;
    }

    case "solid-color": {
      const color = effect.color;
      const amount = effect.amount;

      output[0] = r * (1 - amount) + color.r * amount;
      output[1] = g * (1 - amount) + color.g * amount;
      output[2] = b * (1 - amount) + color.b * amount;
      break;
    }

    case "spot-color": {
      const target = effect.targetColor;

      const dr = r - target.r;
      const dg = g - target.g;
      const db = b - target.b;

      const distance = Math.sqrt(dr * dr + dg * dg + db * db);

      if (distance <= effect.tolerance) {
        output[0] = r;
        output[1] = g;
        output[2] = b;
      } else {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;

        output[0] = gray;
        output[1] = gray;
        output[2] = gray;
      }
      break;
    }

    case "threshold": {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const value = gray >= numberSetting(settings, "threshold", 128)
        ? 255
        : 0;

      output[0] = value;
      output[1] = value;
      output[2] = value;
      break;
    }

    case "vintage": {
      const amount = effect.amount;

      const sepiaR = 0.393 * r + 0.769 * g + 0.189 * b;
      const sepiaG = 0.349 * r + 0.686 * g + 0.168 * b;
      const sepiaB = 0.272 * r + 0.534 * g + 0.131 * b;

      output[0] = r * (1 - amount) + sepiaR * amount;
      output[1] = g * (1 - amount) + sepiaG * amount;
      output[2] = b * (1 - amount) + sepiaB * amount;
      break;
    }

    default:
      output[0] = r;
      output[1] = g;
      output[2] = b;
  }

  return output;
};

// ========================================
// PUBLIC API
// ========================================

export const processPixel = (r, g, b, effect) => {
  if (
    !Number.isFinite(r) ||
    !Number.isFinite(g) ||
    !Number.isFinite(b) ||
    !effect ||
    !effect.type
  ) {
    return [r, g, b];
  }

  try {
    const prepared = prepareEffect(effect);
    const output = new Float64Array(3);

    processPreparedPixelInto(r, g, b, prepared, output);

    return [
      clamp(output[0], 0, 255),
      clamp(output[1], 0, 255),
      clamp(output[2], 0, 255)
    ];
  } catch {
    return [r, g, b];
  }
};

export const preparePixelEffects = (effects = []) => {
  if (!Array.isArray(effects)) return [];

  return effects
    .filter((effect) => effect && effect.enabled !== false && effect.type)
    .map(prepareEffect);
};

export const processPreparedPixel = (
  r,
  g,
  b,
  effect,
  output
) => {
  if (!output) {
    output = new Float64Array(3);
  }

  return processPreparedPixelInto(r, g, b, effect, output);
};
