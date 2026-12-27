// Reusable control definitions
const slider = (label, min, max, step = 1) => ({
  type: "slider",
  label,
  min,
  max,
  step
});

const color = (label) => ({
  type: "color",
  label
});

const toggle = (label) => ({
  type: "toggle",
  label
});

// Effect definition helper
const defineEffect = (
  type,
  name,
  category,
  settings,
  controls = {}
) => ({
  type,
  name,
  category,
  enabled: true,
  settings,
  controls
});

// All Effect Wing effects
export const effectsData = [

  // ==========================================
  // 1. LIGHT & COLOR
  // ==========================================

  defineEffect(
    "brightness-contrast",
    "Brightness / Contrast",
    "Light & Color",
    { brightness: 0, contrast: 0 },
    {
      brightness: slider("Brightness", -100, 100),
      contrast: slider("Contrast", -100, 100)
    }
  ),

  defineEffect(
    "bump-map",
    "Bump Map",
    "Light & Color",
    { strength: 50, softness: 25, depth: 50 },
    {
      strength: slider("Strength", 0, 100),
      softness: slider("Softness", 0, 100),
      depth: slider("Depth", 0, 100)
    }
  ),

  defineEffect(
    "color-balance",
    "Color Balance",
    "Light & Color",
    {
      cyanRed: 0,
      magentaGreen: 0,
      yellowBlue: 0
    },
    {
      cyanRed: slider("Cyan / Red", -100, 100),
      magentaGreen: slider("Magenta / Green", -100, 100),
      yellowBlue: slider("Yellow / Blue", -100, 100)
    }
  ),

  defineEffect(
    "color-temperature",
    "Color Temperature",
    "Light & Color",
    { temperature: 0, tint: 0 },
    {
      temperature: slider("Temperature", -100, 100),
      tint: slider("Tint", -100, 100)
    }
  ),

  defineEffect(
    "color-tune",
    "Color Tune",
    "Light & Color",
    {
      hue: 0,
      saturation: 0,
      lightness: 0
    },
    {
      hue: slider("Hue", -180, 180),
      saturation: slider("Saturation", -100, 100),
      lightness: slider("Lightness", -100, 100)
    }
  ),

  defineEffect(
    "colorize",
    "Colorize",
    "Light & Color",
    { color: "#39b86b", amount: 50 },
    {
      color: color("Color"),
      amount: slider("Amount", 0, 100)
    }
  ),

  defineEffect(
    "dark-glow",
    "Dark Glow",
    "Light & Color",
    { intensity: 50, radius: 20, opacity: 70 },
    {
      intensity: slider("Intensity", 0, 100),
      radius: slider("Radius", 0, 100),
      opacity: slider("Opacity", 0, 100)
    }
  ),

defineEffect(
  "exposure-gamma",
  "Exposure / Gamma",
  "Light & Color",
  { exposure: 0, gamma: 1 },
  {
    exposure: slider("Exposure", 0, 100),
    gamma: slider("Gamma", 0.1, 3, 0.1)
  }
),

  defineEffect(
    "four-color-gradient",
    "Four-color Gradient",
    "Light & Color",
    {
      color1: "#ff4d6d",
      color2: "#ffbe0b",
      color3: "#3a86ff",
      color4: "#8338ec",
      opacity: 100
    },
    {
      color1: color("Color 1"),
      color2: color("Color 2"),
      color3: color("Color 3"),
      color4: color("Color 4"),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "gradient-map",
    "Gradient Map",
    "Light & Color",
    {
      color1: "#000000",
      color2: "#ffffff",
      opacity: 100
    },
    {
      color1: color("Shadow Color"),
      color2: color("Highlight Color"),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "gradient-overlay",
    "Gradient Overlay",
    "Light & Color",
    {
      color1: "#39b86b",
      color2: "#15251c",
      angle: 45,
      opacity: 50
    },
    {
      color1: color("Start Color"),
      color2: color("End Color"),
      angle: slider("Angle", 0, 360),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "highlights-shadows",
    "Highlights and Shadows",
    "Light & Color",
    { highlights: 0, shadows: 0 },
    {
      highlights: slider("Highlights", -100, 100),
      shadows: slider("Shadows", -100, 100)
    }
  ),

  defineEffect(
    "hot-color",
    "Hot Color",
    "Light & Color",
    { intensity: 50, temperature: 50 },
    {
      intensity: slider("Intensity", 0, 100),
      temperature: slider("Temperature", 0, 100)
    }
  ),

  defineEffect(
    "hue-shift",
    "Hue Shift",
    "Light & Color",
    { hue: 0 },
    { hue: slider("Hue", -180, 180) }
  ),

  defineEffect(
    "invert",
    "Invert",
    "Light & Color",
    { amount: 100 },
    { amount: slider("Amount", 0, 100) }
  ),

  defineEffect(
    "light-glow",
    "Light Glow",
    "Light & Color",
    { intensity: 50, radius: 20, opacity: 70 },
    {
      intensity: slider("Intensity", 0, 100),
      radius: slider("Radius", 0, 100),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "long-shadow",
    "Long Shadow",
    "Light & Color",
    {
      color: "#000000",
      distance: 40,
      angle: 45,
      opacity: 60
    },
    {
      color: color("Shadow Color"),
      distance: slider("Distance", 0, 200),
      angle: slider("Angle", 0, 360),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "palette-map",
    "Palette Map",
    "Light & Color",
    {
      color1: "#000000",
      color2: "#39b86b",
      color3: "#ffffff"
    },
    {
      color1: color("Color 1"),
      color2: color("Color 2"),
      color3: color("Color 3")
    }
  ),

  defineEffect(
    "posterize",
    "Posterize",
    "Light & Color",
    { levels: 4 },
    { levels: slider("Levels", 2, 32) }
  ),

  defineEffect(
    "rgb-split",
    "RGB Split",
    "Light & Color",
    { distance: 5, angle: 0 },
    {
      distance: slider("Distance", 0, 30),
      angle: slider("Angle", 0, 360)
    }
  ),

  defineEffect(
    "radial-shadow",
    "Radial Shadow",
    "Light & Color",
    {
      color: "#000000",
      intensity: 50,
      radius: 50,
      opacity: 60
    },
    {
      color: color("Shadow Color"),
      intensity: slider("Intensity", 0, 100),
      radius: slider("Radius", 0, 100),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "rays",
    "Rays",
    "Light & Color",
    { intensity: 50, length: 50, angle: 0 },
    {
      intensity: slider("Intensity", 0, 100),
      length: slider("Length", 0, 100),
      angle: slider("Angle", 0, 360)
    }
  ),

  defineEffect(
    "replace-color",
    "Replace Color",
    "Light & Color",
    {
      sourceColor: "#ff0000",
      targetColor: "#39b86b",
      tolerance: 20
    },
    {
      sourceColor: color("Source Color"),
      targetColor: color("Target Color"),
      tolerance: slider("Tolerance", 0, 100)
    }
  ),

  defineEffect(
    "saturation-vibrance",
    "Saturation / Vibrance",
    "Light & Color",
    { saturation: 0, vibrance: 0 },
    {
      saturation: slider("Saturation", -100, 100),
      vibrance: slider("Vibrance", -100, 100)
    }
  ),

  defineEffect(
    "soft-glow",
    "Soft Glow",
    "Light & Color",
    { intensity: 50, radius: 25, opacity: 70 },
    {
      intensity: slider("Intensity", 0, 100),
      radius: slider("Radius", 0, 100),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "solid-color",
    "Solid Color",
    "Light & Color",
    { color: "#39b86b", opacity: 50 },
    {
      color: color("Color"),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "spectral-map",
    "Spectral Map",
    "Light & Color",
    {
      color1: "#182c8c",
      color2: "#39b86b",
      color3: "#ffcf40"
    },
    {
      color1: color("Shadow Color"),
      color2: color("Midtone Color"),
      color3: color("Highlight Color")
    }
  ),

  defineEffect(
    "spot-color",
    "Spot Color",
    "Light & Color",
    {
      color: "#39b86b",
      saturation: 100,
      tolerance: 30
    },
    {
      color: color("Spot Color"),
      saturation: slider("Saturation", 0, 100),
      tolerance: slider("Tolerance", 0, 100)
    }
  ),

  defineEffect(
    "threshold",
    "Threshold",
    "Light & Color",
    { level: 128 },
    { level: slider("Threshold Level", 0, 255) }
  ),

  // ==========================================
  // 2. EDGES
  // ==========================================

  defineEffect(
    "edge-detect",
    "Edge Detect",
    "Edges",
    { strength: 50, threshold: 30 },
    {
      strength: slider("Strength", 0, 100),
      threshold: slider("Threshold", 0, 255)
    }
  ),

  defineEffect(
    "find-edges",
    "Find Edges",
    "Edges",
    { amount: 100, invert: false },
    {
      amount: slider("Amount", 0, 100),
      invert: toggle("Invert")
    }
  ),

  defineEffect(
    "emboss",
    "Emboss",
    "Edges",
    { strength: 50, angle: 135, depth: 2 },
    {
      strength: slider("Strength", 0, 100),
      angle: slider("Angle", 0, 360),
      depth: slider("Depth", 1, 10)
    }
  ),

  defineEffect(
    "outline",
    "Outline",
    "Edges",
    { color: "#ffffff", thickness: 3, opacity: 100 },
    {
      color: color("Outline Color"),
      thickness: slider("Thickness", 1, 30),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  // ==========================================
  // 3. BLUR
  // ==========================================

  defineEffect(
    "gaussian-blur",
    "Gaussian Blur",
    "Blur",
    { radius: 5 },
    { radius: slider("Blur Radius", 0, 50, 0.5) }
  ),

  defineEffect(
    "motion-blur",
    "Motion Blur",
    "Blur",
    { distance: 20, angle: 0 },
    {
      distance: slider("Distance", 0, 100),
      angle: slider("Angle", 0, 360)
    }
  ),

  defineEffect(
    "radial-blur",
    "Radial Blur",
    "Blur",
    { amount: 30, centerX: 50, centerY: 50 },
    {
      amount: slider("Amount", 0, 100),
      centerX: slider("Center X", 0, 100),
      centerY: slider("Center Y", 0, 100)
    }
  ),

  defineEffect(
    "lens-blur",
    "Lens Blur",
    "Blur",
    { radius: 10, brightness: 0 },
    {
      radius: slider("Radius", 0, 50),
      brightness: slider("Brightness", -100, 100)
    }
  ),

  defineEffect(
    "zoom-blur",
    "Zoom Blur",
    "Blur",
    { amount: 30, centerX: 50, centerY: 50 },
    {
      amount: slider("Amount", 0, 100),
      centerX: slider("Center X", 0, 100),
      centerY: slider("Center Y", 0, 100)
    }
  ),

  // ==========================================
  // 4. GRADIENT
  // ==========================================

  defineEffect(
    "linear-gradient",
    "Linear Gradient",
    "Gradient",
    {
      color1: "#39b86b",
      color2: "#15251c",
      angle: 45,
      opacity: 50
    },
    {
      color1: color("Start Color"),
      color2: color("End Color"),
      angle: slider("Angle", 0, 360),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  defineEffect(
    "radial-gradient",
    "Radial Gradient",
    "Gradient",
    {
      color1: "#ffffff",
      color2: "#000000",
      scale: 100,
      opacity: 50
    },
    {
      color1: color("Center Color"),
      color2: color("Outer Color"),
      scale: slider("Scale", 0, 200),
      opacity: slider("Opacity", 0, 100)
    }
  ),

  // ==========================================
  // 5. BLACK & WHITE
  // ==========================================

  defineEffect(
    "grayscale",
    "Grayscale",
    "Black & White",
    { amount: 100 },
    { amount: slider("Amount", 0, 100) }
  ),

  defineEffect(
    "monochrome",
    "Monochrome",
    "Black & White",
    { color: "#000000", amount: 100 },
    {
      color: color("Tone Color"),
      amount: slider("Amount", 0, 100)
    }
  ),

  defineEffect(
    "duotone",
    "Duotone",
    "Black & White",
    { shadowColor: "#182c8c", highlightColor: "#ffcf40" },
    {
      shadowColor: color("Shadow Color"),
      highlightColor: color("Highlight Color")
    }
  ),

  // ==========================================
  // 6. DISTORTION
  // ==========================================

  defineEffect(
    "wave",
    "Wave",
    "Distortion",
    { amplitude: 10, frequency: 5, angle: 0 },
    {
      amplitude: slider("Amplitude", 0, 100),
      frequency: slider("Frequency", 1, 30),
      angle: slider("Angle", 0, 360)
    }
  ),

  defineEffect(
    "ripple",
    "Ripple",
    "Distortion",
    { strength: 30, wavelength: 20 },
    {
      strength: slider("Strength", 0, 100),
      wavelength: slider("Wavelength", 1, 100)
    }
  ),

  defineEffect(
    "twirl",
    "Twirl",
    "Distortion",
    { angle: 90, radius: 50 },
    {
      angle: slider("Angle", -360, 360),
      radius: slider("Radius", 0, 100)
    }
  ),

  defineEffect(
    "pixelate",
    "Pixelate",
    "Distortion",
    { size: 8 },
    { size: slider("Pixel Size", 2, 100) }
  ),

  // ==========================================
  // 7. NOISE
  // ==========================================

  defineEffect(
    "add-noise",
    "Add Noise",
    "Noise",
    { amount: 20, monochrome: false },
    {
      amount: slider("Amount", 0, 100),
      monochrome: toggle("Monochrome")
    }
  ),

  defineEffect(
    "film-grain",
    "Film Grain",
    "Noise",
    { amount: 25, size: 50 },
    {
      amount: slider("Amount", 0, 100),
      size: slider("Grain Size", 1, 100)
    }
  ),

  defineEffect(
    "noise-reduction",
    "Noise Reduction",
    "Noise",
    { strength: 50 },
    { strength: slider("Strength", 0, 100) }
  ),

  // ==========================================
  // 8. RETRO
  // ==========================================

  defineEffect(
    "vintage",
    "Vintage",
    "Retro",
    { intensity: 60, fade: 20, warmth: 30 },
    {
      intensity: slider("Intensity", 0, 100),
      fade: slider("Fade", 0, 100),
      warmth: slider("Warmth", -100, 100)
    }
  ),

  defineEffect(
    "film",
    "Film",
    "Retro",
    { intensity: 60, grain: 20, fade: 10 },
    {
      intensity: slider("Intensity", 0, 100),
      grain: slider("Grain", 0, 100),
      fade: slider("Fade", 0, 100)
    }
  ),

  defineEffect(
    "vhs",
    "VHS",
    "Retro",
    { intensity: 60, noise: 30, distortion: 20 },
    {
      intensity: slider("Intensity", 0, 100),
      noise: slider("Noise", 0, 100),
      distortion: slider("Distortion", 0, 100)
    }
  ),

  defineEffect(
    "chromatic-aberration",
    "Chromatic Aberration",
    "Retro",
    { amount: 10, angle: 0 },
    {
      amount: slider("Amount", 0, 50),
      angle: slider("Angle", 0, 360)
    }
  ),

  // ==========================================
  // 9. STYLIZE
  // ==========================================

  defineEffect(
    "sketch",
    "Sketch",
    "Stylize",
    { intensity: 70, detail: 50 },
    {
      intensity: slider("Intensity", 0, 100),
      detail: slider("Detail", 0, 100)
    }
  ),

  defineEffect(
    "cartoon",
    "Cartoon",
    "Stylize",
    { strength: 70, detail: 50, colors: 8 },
    {
      strength: slider("Strength", 0, 100),
      detail: slider("Detail", 0, 100),
      colors: slider("Color Levels", 2, 32)
    }
  ),

  defineEffect(
    "halftone",
    "Halftone",
    "Stylize",
    { size: 6, angle: 45, contrast: 50 },
    {
      size: slider("Dot Size", 1, 30),
      angle: slider("Angle", 0, 360),
      contrast: slider("Contrast", 0, 100)
    }
  ),


  // ==========================================
  // 10. OTHER
  // ==========================================

   defineEffect(
    "oil-paint",
    "Oil Paint",
    "Stylize",
    { intensity: 50, brushSize: 5 },
    {
      intensity: slider("Intensity", 0, 100),
      brushSize: slider("Brush Size", 1, 30)
    }
  )
];

// Category list
export const effectCategories = [
  "Light & Color",
  "Edges",
  "Blur",
  "Gradient",
  "Black & White",
  "Distortion",
  "Noise",
  "Retro",
  "Stylize",
];

// Find an effect by its unique type
export const getEffectDefinition = (type) => {
  return effectsData.find((effect) => effect.type === type);
};

// Get effects belonging to a category
export const getEffectsByCategory = (category) => {
  return effectsData.filter(
    (effect) => effect.category === category
  );
};

// Create a fresh effect instance for a layer

export const createEffectInstance = (type) => {
  const definition = getEffectDefinition(type);

  if (!definition) return null;

  return {
    id: `${type}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 9)}`,

    type: definition.type,
    name: definition.name,
    category: definition.category,

    enabled: true,

    settings: { ...definition.settings },
    controls: { ...definition.controls }
  };
};
