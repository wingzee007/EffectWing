
import { useMemo, useState } from "react";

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

// ========================================
// EFFECTS PAGE
// ========================================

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
        return renderSliderControl(
          effect,
          key,
          control
        );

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
                handleUpdateSetting(
                  effect.id,
                  key,
                  event.target.value
                )
              }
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
    <main className="effects-page">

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
        <div className="effects-gallery">
          <div className="effects-gallery-heading">
            <h3>
              {search.trim()
                ? "Search Results"
                : activeCategory}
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
                  onClick={() =>
                    handleAddEffect(effect.type)
                  }
                >
                  <div className="effect-card-preview">
                    <Sparkles size={23} />
                  </div>

                  <span>{effect.name}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="effects-no-results">
              No effects found.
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
