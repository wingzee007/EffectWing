
import { useEffect, useMemo, useRef, useState } from "react";

import { renderLayerWithEffects } from "../../utils/effectsRenderer.js";

import {
  X,
  Search,
  Sun,
  Scan,
  Droplet,
  Layers,
  ImagePlus,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus
} from "lucide-react";

import {
  effectCategories,
  getEffectsByCategory,
  createEffectInstance
} from "../../data/effectsData";

import "../../styles/effectsPage.css";

// ========================================
// EFFECT PREVIEW STYLES
// ========================================


// ========================================
// CATEGORY ICONS
// ========================================

const categoryIcons = {
  "Light & Color": Sun,
  Edges: Scan,
  Blur: Droplet,
  Gradient: Layers,
  "Black & White": Sun,
  Distortion: SlidersHorizontal,
  Noise: Sparkles,
  Retro: ImagePlus,
  Stylize: Sparkles
};

const SEGMENT_COUNT = 20;
const EFFECT_PREVIEW_IMAGE = `${import.meta.env.BASE_URL}brand/SCENE.jpg`;

// ========================================
// SHARED EFFECT PREVIEW CACHE
// ========================================

const previewImagePromises = new Map();
const previewResultCache = new Map();
const previewRenderPromises = new Map();

const MAX_PREVIEW_CACHE = 72;

function loadPreviewImage(src) {
  if (previewImagePromises.has(src)) {
    return previewImagePromises.get(src);
  }

  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";

    image.onload = () => resolve(image);
    image.onerror = () => reject(
      new Error("Effect preview image failed to load.")
    );

    image.src = src;
  });

  previewImagePromises.set(src, promise);

  promise.catch(() => {
    previewImagePromises.delete(src);
  });

  return promise;
}

async function getRenderedEffectPreview(effect, src) {
  const cacheKey = `${src}::${effect.type}`;

  if (previewResultCache.has(cacheKey)) {
    return previewResultCache.get(cacheKey);
  }

  if (previewRenderPromises.has(cacheKey)) {
    return previewRenderPromises.get(cacheKey);
  }

  const renderPromise = (async () => {
    const image = await loadPreviewImage(src);

    const previewEffect = getEffectPreviewInstance(effect);

    if (!previewEffect) return null;

    const result = renderLayerWithEffects(
      image,
      [previewEffect],
      {},
      {
        preview: true,
        maxDimension: 240
      }
    );

    if (!result) return null;

    previewResultCache.set(cacheKey, result);

    // Keep the cache bounded to avoid unlimited memory growth.
    if (previewResultCache.size > MAX_PREVIEW_CACHE) {
      const oldestKey = previewResultCache.keys().next().value;
      previewResultCache.delete(oldestKey);
    }

    return result;
  })();

  previewRenderPromises.set(cacheKey, renderPromise);

  try {
    return await renderPromise;
  } finally {
    previewRenderPromises.delete(cacheKey);
  }
}

// ========================================
// EFFECT PREVIEW CONFIGURATION
// ========================================


const getEffectPreviewInstance = (effect) => {
  const previewEffect = createEffectInstance(effect.type);

  if (!previewEffect) return null;

  const previewSettings = {
    // ========================================
    // LIGHT & COLOR
    // ========================================

    "dark-glow": {
      intensity: 90,
      radius: 55,
      opacity: 95
    },

    "light-glow": {
      intensity: 90,
      radius: 55,
      opacity: 95
    },

    "soft-glow": {
      intensity: 85,
      radius: 45,
      opacity: 90
    },

    "long-shadow": {
      distance: 100,
      angle: 45,
      opacity: 90,
      color: "#000000"
    },

    "radial-shadow": {
      intensity: 90,
      radius: 35,
      opacity: 90,
      color: "#000000"
    },

    "bump-map": {
      strength: 90,
      softness: 35,
      depth: 85
    },

    "rays": {
      intensity: 90,
      length: 90,
      angle: 0
    },

    // ========================================
    // GRADIENT
    // ========================================

    "four-color-gradient": {
      opacity: 95,
      color1: "#ff1744",
      color2: "#ffea00",
      color3: "#00e5ff",
      color4: "#7c4dff"
    },

    "gradient-overlay": {
      opacity: 90,
      angle: 45,
      color1: "#ff1744",
      color2: "#1600a8"
    },

    "linear-gradient": {
      opacity: 90,
      angle: 45,
      color1: "#ff1744",
      color2: "#1600a8"
    },

    "radial-gradient": {
      opacity: 90,
      scale: 100,
      color1: "#ffffff",
      color2: "#1600a8"
    },

    // ========================================
    // BLUR
    // ========================================

    "gaussian-blur": {
      radius: 12
    },

    "motion-blur": {
      distance: 65,
      angle: 30
    },

    "radial-blur": {
      amount: 75,
      centerX: 50,
      centerY: 50
    },

    "lens-blur": {
      radius: 16,
      brightness: 15
    },

    "zoom-blur": {
      amount: 80,
      centerX: 50,
      centerY: 50
    },

    // ========================================
    // DISTORTION
    // ========================================

    "rgb-split": {
      distance: 18,
      angle: 0
    },

    "chromatic-aberration": {
      amount: 35,
      angle: 45
    },

    "wave": {
      amplitude: 35,
      frequency: 8,
      angle: 0
    },

    "ripple": {
      strength: 55,
      wavelength: 16
    },

    "twirl": {
      angle: 270,
      radius: 75
    },

    "pixelate": {
      size: 14
    },

    // ========================================
    // NOISE
    // ========================================

    "add-noise": {
      amount: 55,
      monochrome: false
    },

    "film-grain": {
      amount: 65,
      size: 65
    },

    "noise-reduction": {
      strength: 90
    },

    // ========================================
    // RETRO
    // ========================================

    "film": {
      intensity: 90,
      grain: 75,
      fade: 35
    },

    "vhs": {
      intensity: 95,
      noise: 75,
      distortion: 70
    },

    // ========================================
    // EDGES
    // ========================================

    "edge-detect": {
      strength: 100,
      threshold: 15
    },

    "find-edges": {
      amount: 100,
      invert: false
    },

    "emboss": {
      strength: 100,
      angle: 135,
      depth: 5
    },

    "outline": {
      thickness: 4,
      opacity: 100,
      color: "#ffffff"
    },

    // ========================================
    // STYLIZE
    // ========================================

    "sketch": {
      amount: 100,
      intensity: 90
    },

    "cartoon": {
      strength: 100,
      detail: 75,
      colors: 6
    },

    "halftone": {
      amount: 100,
      dotSize: 6,
      contrast: 150
    },

    "oil-paint": {
      intensity: 100,
      brushSize: 12
    }
  };

  previewEffect.enabled = true;

  previewEffect.settings = {
    ...(previewEffect.settings || {}),
    ...(previewSettings[effect.type] || {})
  };

  return previewEffect;
};

// ========================================
// EFFECTS PAGE
// ========================================

function EffectCardPreview({ effect, src }) {
  const canvasRef = useRef(null);

  const effectType = effect.type;
  const effectName = effect.name;

  useEffect(() => {
    let cancelled = false;
    let started = false;
    let observer = null;

    const canvas = canvasRef.current;

    if (!canvas) return;

    const renderPreview = async () => {
      if (started || cancelled) return;

      started = true;

      try {
        const result = await getRenderedEffectPreview(
          {
            type: effectType,
            name: effectName
          },
          src
        );

        if (cancelled || !result) return;

        const targetCanvas = canvasRef.current;

        if (!targetCanvas) return;

        if (
          targetCanvas.width !== result.width ||
          targetCanvas.height !== result.height
        ) {
          targetCanvas.width = result.width;
          targetCanvas.height = result.height;
        }

        const context = targetCanvas.getContext("2d");

        if (!context) return;

        context.clearRect(
          0,
          0,
          targetCanvas.width,
          targetCanvas.height
        );

        context.drawImage(result, 0, 0);

      } catch (error) {
        if (!cancelled) {
          console.warn(
            `Effect preview failed: ${effectType}`,
            error
          );
        }
      }
    };

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            renderPreview();
            observer?.disconnect();
            observer = null;
          }
        },
        {
          root: null,
          rootMargin: "160px",
          threshold: 0.01
        }
      );

      observer.observe(canvas);
    } else {
      renderPreview();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      observer = null;
    };

  }, [effectType, effectName, src]);

  return (
    <canvas
      ref={canvasRef}
      className="effect-preview-canvas"
      aria-label={`${effectName} preview`}
    />
  );
}

function EffectsPage({
  layers = [],
  selectedLayer,
  onSelectLayer,
  onClose,
  canvasContent,
  appliedEffects = [],
  onAddEffect,
  onRemoveEffect,
  onToggleEffect,
  onUpdateEffect
}) {
  const [activeCategory, setActiveCategory] =
    useState("Light & Color");

  const [search, setSearch] = useState("");
  const [expandedEffects, setExpandedEffects] = useState({});
  // ======================================
// RESIZABLE EFFECTS PANEL
// ======================================

// ======================================
// COLOR PICKER UPDATE THROTTLING
// ======================================

const colorUpdateTimersRef = useRef(new Map());
const pendingColorUpdatesRef = useRef(new Map());
const lastColorUpdateRef = useRef(new Map());

useEffect(() => {
  const timers = colorUpdateTimersRef.current;
  const pendingUpdates = pendingColorUpdatesRef.current;
  const lastUpdates = lastColorUpdateRef.current;

  return () => {
    timers.forEach((timer) => {
      clearTimeout(timer);
    });

    timers.clear();
    pendingUpdates.clear();
    lastUpdates.clear();
  };
}, []);

const [effectsPanelWidth, setEffectsPanelWidth] = useState(380);

const effectsPageRef = useRef(null);
const resizeStartRef = useRef(null);

const handleResizeStart = (event) => {
  if (event.button !== 0) return;

  event.preventDefault();

  resizeStartRef.current = {
    startX: event.clientX,
    startWidth: effectsPanelWidth
  };

  event.currentTarget.focus();
  event.currentTarget.setPointerCapture(event.pointerId);
};

const handleResizeMove = (event) => {
  if (!resizeStartRef.current) return;

  const pageWidth =
    effectsPageRef.current?.getBoundingClientRect().width || 0;

  const minWidth = 320;
  const maxWidth = Math.max(
    minWidth,
    Math.min(650, pageWidth - 420)
  );

  const delta =
    resizeStartRef.current.startX - event.clientX;

  const nextWidth = Math.min(
    maxWidth,
    Math.max(
      minWidth,
      resizeStartRef.current.startWidth + delta
    )
  );

  setEffectsPanelWidth(nextWidth);
};

const handleResizeEnd = (event) => {
  resizeStartRef.current = null;

  if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
    event.currentTarget.releasePointerCapture(event.pointerId);
  }
};

const handleResizeKeyDown = (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
    return;
  }

  event.preventDefault();

  const pageWidth =
    effectsPageRef.current?.getBoundingClientRect().width || 0;

  const minWidth = 320;
  const maxWidth = Math.max(
    minWidth,
    Math.min(650, pageWidth - 420)
  );

  const direction = event.key === "ArrowLeft" ? 1 : -1;

  setEffectsPanelWidth((previous) =>
    Math.min(
      maxWidth,
      Math.max(minWidth, previous + direction * 20)
    )
  );
};

  // ======================================
  // IMAGE LAYERS
  // ======================================

  const imageLayers = Array.isArray(layers)
    ? layers.filter(
        (layer) =>
          layer &&
          layer.type !== "text" &&
          layer.src
      )
    : [];

  const selectedImage = imageLayers.find(
    (layer) => layer.id === selectedLayer
  );

  const currentEffects = Array.isArray(appliedEffects)
    ? appliedEffects
    : [];

  // ======================================
  // FILTER EFFECTS
  // ======================================

  const visibleEffects = useMemo(() => {
    const query = search.trim().toLowerCase();

    const effects = query
      ? effectCategories.flatMap((category) =>
          getEffectsByCategory(category)
        )
      : getEffectsByCategory(activeCategory);

    return effects.filter((effect) =>
      effect.name.toLowerCase().includes(query)
    );
  }, [activeCategory, search]);

  // ======================================
  // EFFECT HANDLERS
  // ======================================

  const handleAddEffect = (effectType) => {
    if (!selectedImage) return;

    const newEffect = createEffectInstance(effectType);

    if (!newEffect) return;

    onAddEffect?.(newEffect);

    setExpandedEffects((previous) => ({
      ...previous,
      [newEffect.id]: true
    }));
  };

  const handleRemoveEffect = (effectId) => {
    onRemoveEffect?.(effectId);

    setExpandedEffects((previous) => {
      const updated = { ...previous };
      delete updated[effectId];
      return updated;
    });
  };

  const handleToggleEffect = (effectId) => {
    onToggleEffect?.(effectId);
  };

  const handleUpdateSetting = (
    effectId,
    settingKey,
    value
  ) => {
    onUpdateEffect?.(effectId, settingKey, value);
  };

  const flushColorUpdate = (updateKey) => {
  const pending = pendingColorUpdatesRef.current.get(updateKey);

  if (!pending) return;

  const timer = colorUpdateTimersRef.current.get(updateKey);

  if (timer) {
    clearTimeout(timer);
  }

  colorUpdateTimersRef.current.delete(updateKey);
  pendingColorUpdatesRef.current.delete(updateKey);

  lastColorUpdateRef.current.set(
    updateKey,
    Date.now()
  );

  handleUpdateSetting(
    pending.effectId,
    pending.settingKey,
    pending.value
  );
};

const handleColorSettingChange = (
  effectId,
  settingKey,
  value
) => {
  const updateKey = `${effectId}:${settingKey}`;
  const now = Date.now();

  pendingColorUpdatesRef.current.set(updateKey, {
    effectId,
    settingKey,
    value
  });

  const lastUpdate =
    lastColorUpdateRef.current.get(updateKey) || 0;

  const elapsed = now - lastUpdate;
  const throttleInterval = 80;

  if (elapsed >= throttleInterval) {
    flushColorUpdate(updateKey);
    return;
  }

  if (!colorUpdateTimersRef.current.has(updateKey)) {
    const timer = setTimeout(() => {
      flushColorUpdate(updateKey);
    }, throttleInterval - elapsed);

    colorUpdateTimersRef.current.set(updateKey, timer);
  }
};

  const toggleExpanded = (effectId) => {
    setExpandedEffects((previous) => ({
      ...previous,
      [effectId]: !previous[effectId]
    }));
  };

  // ======================================
  // VALUE HELPERS
  // ======================================

  const clampValue = (value, min, max) => {
    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
      return min;
    }

    return Math.min(max, Math.max(min, numericValue));
  };

  const snapValue = (value, min, max, step = 1) => {
    const safeStep =
      Number.isFinite(Number(step)) && Number(step) > 0
        ? Number(step)
        : 1;

    const safeValue = clampValue(value, min, max);

    const snapped =
      min +
      Math.round((safeValue - min) / safeStep) * safeStep;

    return Number(
      clampValue(snapped, min, max).toFixed(4)
    );
  };

  // ======================================
  // SLIDER HANDLERS
  // ======================================

  const changeSliderValue = (
    effect,
    key,
    control,
    direction
  ) => {
    const min = control.min ?? 0;
    const max = control.max ?? 100;
    const step = control.step ?? 1;

    const currentValue = clampValue(
      effect.settings?.[key] ?? min,
      min,
      max
    );

    const nextValue = snapValue(
      currentValue + direction * step,
      min,
      max,
      step
    );

    handleUpdateSetting(effect.id, key, nextValue);
  };

  const setSegmentValue = (
    effect,
    key,
    control,
    segmentIndex
  ) => {
    const min = control.min ?? 0;
    const max = control.max ?? 100;
    const step = control.step ?? 1;

    const rawValue =
      min +
      ((segmentIndex + 1) / SEGMENT_COUNT) *
        (max - min);

    const nextValue = snapValue(
      rawValue,
      min,
      max,
      step
    );

    handleUpdateSetting(effect.id, key, nextValue);
  };

  // ======================================
  // SLIDER CONTROL
  // ======================================

  const renderSliderControl = (effect, key, control) => {
    const min = control.min ?? 0;
    const max = control.max ?? 100;

    const value = clampValue(
      effect.settings?.[key] ?? min,
      min,
      max
    );

    const progress =
      max === min ? 0 : (value - min) / (max - min);

    const filledSegments = Math.round(
      progress * SEGMENT_COUNT
    );

    return (
      <div className="effect-setting-control" key={key}>
        <div className="effect-setting-heading">
          <span>{control.label || key}</span>
          <strong>{Number(value.toFixed(2))}</strong>
        </div>

        <div className="effect-segment-row">
          <button
            type="button"
            className="effect-step-btn"
            onClick={() =>
              changeSliderValue(effect, key, control, -1)
            }
            disabled={value <= min}
            title="Decrease value"
            aria-label={`Decrease ${control.label || key}`}
          >
            <Minus size={15} />
          </button>

          <div className="effect-segments">
            {Array.from(
              { length: SEGMENT_COUNT },
              (_, index) => {
                const segmentValue =
                  min +
                  ((index + 1) / SEGMENT_COUNT) *
                    (max - min);

                return (
                  <button
                    type="button"
                    key={index}
                    className={`effect-segment ${
                      index < filledSegments ? "filled" : ""
                    }`}
                    onClick={() =>
                      setSegmentValue(
                        effect,
                        key,
                        control,
                        index
                      )
                    }
                    title={`Set ${control.label || key}`}
                    aria-label={`Set ${
                      control.label || key
                    } to ${Number(segmentValue.toFixed(2))}`}
                  />
                );
              }
            )}
          </div>

          <button
            type="button"
            className="effect-step-btn"
            onClick={() =>
              changeSliderValue(effect, key, control, 1)
            }
            disabled={value >= max}
            title="Increase value"
            aria-label={`Increase ${control.label || key}`}
          >
            <Plus size={15} />
          </button>
        </div>

        <div className="effect-setting-range">
          <small>{min}</small>
          <small>{max}</small>
        </div>
      </div>
    );
  };

  // ======================================
  // SETTING CONTROLS
  // ======================================

 const renderSettingControl = (
  effect,
  key,
  control
) => {
  if (!control || typeof control !== "object") {
    return null;
  }

  const value = effect.settings?.[key];

  switch (control.type) {
    case "slider":
      return renderSliderControl(effect, key, control);

    case "color":
      return (
        <div
          className="effect-setting-control"
          key={key}
        >
          <div className="effect-setting-heading">
            <span>{control.label || key}</span>
          </div>

          <input
            className="effect-color-input"
            type="color"
            value={value || "#ffffff"}
            onChange={(event) =>
              handleColorSettingChange(
                effect.id,
                key,
                event.target.value
              )
            }
            onBlur={() => {
              flushColorUpdate(`${effect.id}:${key}`);
            }}
          />
        </div>
      );

    case "toggle":
      return (
        <div
          className="effect-setting-control effect-setting-toggle"
          key={key}
        >
          <span>{control.label || key}</span>

          <button
            type="button"
            className={`effects-toggle ${
              value ? "enabled" : ""
            }`}
            onClick={() =>
              handleUpdateSetting(
                effect.id,
                key,
                !value
              )
            }
            title={`Toggle ${control.label || key}`}
            aria-label={`Toggle ${control.label || key}`}
            aria-pressed={!!value}
          >
            <span />
          </button>
        </div>
      );

    case "select":
      return (
        <div
          className="effect-setting-control"
          key={key}
        >
          <div className="effect-setting-heading">
            <span>{control.label || key}</span>
          </div>

          <select
            className="effect-select-input"
            value={value ?? ""}
            onChange={(event) =>
              handleUpdateSetting(
                effect.id,
                key,
                event.target.value
              )
            }
          >
            {(control.options || []).map((option) => {
              const optionValue =
                typeof option === "object"
                  ? option.value
                  : option;

              const optionLabel =
                typeof option === "object"
                  ? option.label
                  : option;

              return (
                <option
                  key={optionValue}
                  value={optionValue}
                >
                  {optionLabel}
                </option>
              );
            })}
          </select>
        </div>
      );

    default:
      return null;
  }
};

  // ======================================
  // RENDER
  // ======================================

  return (
    <main
  ref={effectsPageRef}
  className="effects-page"
  style={{
    "--effects-panel-width": `${effectsPanelWidth}px`
  }}
>

      {/* HEADER */}
      <header className="effects-header">
        <div className="effects-heading">
          <Sparkles size={23} />
          <h2>Effects</h2>
        </div>

        <button
          type="button"
          className="effects-close-btn"
          onClick={() => onClose?.()}
          title="Close Effects"
          aria-label="Close Effects"
        >
          <X size={22} />
        </button>
      </header>

      {/* CANVAS PREVIEW */}
      <section className="effects-canvas-area">
        <div className="effects-canvas-preview">
          {canvasContent || (
            <div className="effects-no-image">
              <ImagePlus size={30} />
              <span>Canvas preview</span>
            </div>
          )}
        </div>
      </section>

      {/* DESKTOP PANEL RESIZER */}
<div
  className="effects-resize-divider"
  role="separator"
  aria-label="Resize effects panel"
  aria-orientation="vertical"
  aria-valuemin={320}
  aria-valuemax={650}
  aria-valuenow={Math.round(effectsPanelWidth)}
  tabIndex={0}
  onPointerDown={handleResizeStart}
  onPointerMove={handleResizeMove}
  onPointerUp={handleResizeEnd}
  onPointerCancel={handleResizeEnd}
  onLostPointerCapture={() => {
    resizeStartRef.current = null;
  }}
  onKeyDown={handleResizeKeyDown}
/>

      {/* IMAGE SELECTION */}
      <section className="effects-image-section">
        <div className="effects-section-heading">
          <span>Images</span>
          <span>{imageLayers.length} images</span>
        </div>

        <div className="effects-image-strip">
          {imageLayers.length > 0 ? (
            imageLayers.map((layer) => (
              <button
                type="button"
                key={layer.id}
                className={`effects-image-item ${
                  selectedLayer === layer.id ? "selected" : ""
                }`}
                onClick={() => onSelectLayer?.(layer.id)}
                title={layer.name}
                aria-label={`Select ${layer.name || "image layer"}`}
                aria-pressed={selectedLayer === layer.id}
              >
                <img
                  src={layer.src}
                  alt={layer.name || "Image layer"}
                />
              </button>
            ))
          ) : (
            <div className="effects-image-empty">
              No images imported
            </div>
          )}
        </div>

        {selectedImage && (
          <div className="effects-selected-name">
            Editing: {selectedImage.name}
          </div>
        )}
      </section>

      {/* EFFECTS WORKSPACE */}
      <section className="effects-workspace">

        <div className="effects-section-heading">
          <span>Explore Effects</span>
        </div>

        {/* SEARCH */}
        <div className="effects-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search effects..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            aria-label="Search effects"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* CATEGORIES */}
        <nav
          className="effects-categories"
          aria-label="Effect categories"
        >
          {effectCategories.map((name) => {
            const Icon = categoryIcons[name] || Layers;

            return (
              <button
                type="button"
                key={name}
                className={
                  activeCategory === name ? "active" : ""
                }
                onClick={() => setActiveCategory(name)}
                aria-pressed={activeCategory === name}
              >
                <Icon size={17} />
                <span>{name}</span>
              </button>
            );
          })}
        </nav>

        {/* EFFECT GALLERY */}
        
{/* EFFECT GALLERY */}
{/* EFFECT GALLERY */}
<div className="effects-gallery">

  <div className="effects-gallery-heading">
    <h3>
      {search.trim() ? "Search Results" : activeCategory}
    </h3>

    <span>{visibleEffects.length} effects</span>
  </div>

  {visibleEffects.length > 0 ? (
    <div className="effects-grid">

      {visibleEffects.map((effect) => (
        <button
          className="effect-card"
          key={effect.type}
          type="button"
          title={`Add ${effect.name}`}
          disabled={!selectedImage}
          onClick={() => handleAddEffect(effect.type)}
        >
          <div className="effect-card-preview">
            <EffectCardPreview
              effect={effect}
              src={EFFECT_PREVIEW_IMAGE}
            />
          </div>

          <span className="effect-card-name">
            {effect.name}
          </span>
        </button>
      ))}

    </div>
  ) : (
    <div className="effects-applied-empty">
      <Search size={22} />
      <span>No effects found.</span>
    </div>
  )}

</div>


        {/* APPLIED EFFECTS */}
        <div className="effects-applied-section">
          <div className="effects-gallery-heading">
            <h3>Applied Effects</h3>
            <span>{currentEffects.length} effects</span>
          </div>

          {currentEffects.length > 0 ? (
            <div className="effects-applied-list">
              {currentEffects.map((effect) => {
                const isExpanded =
                  !!expandedEffects[effect.id];

                const controls =
                  effect.controls &&
                  typeof effect.controls === "object" &&
                  !Array.isArray(effect.controls)
                    ? effect.controls
                    : {};

                return (
                  <div
                    className={`effects-applied-item ${
                      isExpanded ? "expanded" : ""
                    }`}
                    key={effect.id}
                  >
                    {/* EFFECT HEADER */}
                    <div className="effects-applied-top">

                      <button
                        type="button"
                        className={`effects-toggle ${
                          effect.enabled ? "enabled" : ""
                        }`}
                        onClick={() =>
                          handleToggleEffect(effect.id)
                        }
                        title={
                          effect.enabled
                            ? "Disable effect"
                            : "Enable effect"
                        }
                        aria-label={
                          effect.enabled
                            ? `Disable ${effect.name}`
                            : `Enable ${effect.name}`
                        }
                        aria-pressed={!!effect.enabled}
                      >
                        <span />
                      </button>

                      <div className="effects-applied-info">
                        <strong>
                          {effect.name || "Unnamed Effect"}
                        </strong>

                        <small>
                          {effect.category || "Other"}
                        </small>
                      </div>

                      <button
                        type="button"
                        className="effect-expand-btn"
                        onClick={() =>
                          toggleExpanded(effect.id)
                        }
                        title={
                          isExpanded
                            ? "Collapse settings"
                            : "Expand settings"
                        }
                        aria-label={
                          isExpanded
                            ? `Collapse ${effect.name || "effect"} settings`
                            : `Expand ${effect.name || "effect"} settings`
                        }
                        aria-expanded={!!isExpanded}
                      >
                        {isExpanded ? (
                          <ChevronUp size={19} />
                        ) : (
                          <ChevronDown size={19} />
                        )}
                      </button>

                      <button
                        type="button"
                        className="effects-remove-btn"
                        onClick={() =>
                          handleRemoveEffect(effect.id)
                        }
                        title="Remove effect"
                        aria-label={`Remove ${
                          effect.name || "effect"
                        }`}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    {/* EFFECT SETTINGS */}
                    {isExpanded && (
                      <div className="effect-settings-panel">
                        {Object.keys(controls).length > 0 ? (
                          Object.entries(controls).map(
                            ([key, control]) =>
                              renderSettingControl(
                                effect,
                                key,
                                control
                              )
                          )
                        ) : (
                          <div className="effect-no-settings">
                            No adjustable settings available.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="effects-applied-empty">
              <SlidersHorizontal size={22} />

              <span>
                Effects added to your image will appear here.
              </span>
            </div>
          )}
        </div>

      </section>
    </main>
  );
}

export default EffectsPage;
