
import {
  Sun,
  Contrast,
  Droplets,
  SlidersHorizontal,
  RotateCcw,
  Minus,
  Plus
} from "lucide-react";

import "../../styles/adjustments.css";

const adjustmentOptions = [
  {
    id: "exposure",
    label: "Exposure",
    icon: SlidersHorizontal,
    min: -100,
    max: 100
  },
  {
    id: "brightness",
    label: "Brightness",
    icon: Sun,
    min: -100,
    max: 100
  },
  {
    id: "contrast",
    label: "Contrast",
    icon: Contrast,
    min: -100,
    max: 100
  },
  {
    id: "saturation",
    label: "Saturation",
    icon: Droplets,
    min: -100,
    max: 100
  }
];

const DOT_COUNT = 21;

function AdjustmentsPanel({
  adjustments = {},
  activeAdjustment = "exposure",
  onSelectAdjustment,
  onChange
}) {
  const activeOption =
    adjustmentOptions.find(
      (option) => option.id === activeAdjustment
    ) || adjustmentOptions[0];

  const rawValue = Number(
    adjustments[activeOption.id] ?? 0
  );

  const value = Number.isFinite(rawValue)
    ? Math.min(
        activeOption.max,
        Math.max(activeOption.min, rawValue)
      )
    : 0;

  const activeDotIndex = Math.round(
    ((value - activeOption.min) /
      (activeOption.max - activeOption.min)) *
      (DOT_COUNT - 1)
  );

  const updateValue = (newValue) => {
    const nextValue = Math.min(
      activeOption.max,
      Math.max(activeOption.min, newValue)
    );

    if (
      nextValue !== value &&
      typeof onChange === "function"
    ) {
      onChange(activeOption.id, nextValue);
    }
  };

  const handleReset = () => {
    updateValue(0);
  };

  const handleSelectDot = (index) => {
    const nextValue =
      activeOption.min +
      (index / (DOT_COUNT - 1)) *
        (activeOption.max - activeOption.min);

    updateValue(Math.round(nextValue));
  };

  return (
    <div className="adjustments-panel">

      <div className="adjustment-slider-area">

        <div className="adjustment-value">

          <div className="adjustment-value-info">
            <span className="adjustment-active-label">
              {activeOption.label}
            </span>

            <span className="adjustment-active-value">
              {value > 0 ? `+${value}` : value}
            </span>
          </div>

          <button
            type="button"
            className="adjustment-reset-btn"
            onClick={handleReset}
            disabled={value === 0}
            aria-label={`Reset ${activeOption.label}`}
            title="Reset adjustment"
          >
            <RotateCcw size={15} />
            <span>Reset</span>
          </button>

        </div>

        {/* Dotted adjustment control */}

        <div className="adjustment-dotted-control">

          <button
            type="button"
            className="adjustment-step-btn"
            onClick={() => updateValue(value - 1)}
            disabled={value <= activeOption.min}
            aria-label={`Decrease ${activeOption.label}`}
          >
            <Minus size={15} />
          </button>

          <div
            className="adjustment-dots"
            role="group"
            aria-label={`${activeOption.label} adjustment values`}
          >
            {Array.from(
              { length: DOT_COUNT },
              (_, index) => {
                const dotValue =
                  activeOption.min +
                  (index / (DOT_COUNT - 1)) *
                    (activeOption.max - activeOption.min);

                const isActive = index <= activeDotIndex;

                return (
                  <button
                    type="button"
                    key={index}
                    className={`adjustment-dot ${
                      isActive ? "active" : ""
                    }`}
                    onClick={() => handleSelectDot(index)}
                    aria-label={`${Math.round(dotValue)}`}
                    aria-pressed={index === activeDotIndex}
                  />
                );
              }
            )}
          </div>

          <button
            type="button"
            className="adjustment-step-btn"
            onClick={() => updateValue(value + 1)}
            disabled={value >= activeOption.max}
            aria-label={`Increase ${activeOption.label}`}
          >
            <Plus size={15} />
          </button>

        </div>

        <div className="adjustment-dotted-limits">
          <span>-100</span>
          <span>0</span>
          <span>+100</span>
        </div>

      </div>

      {/* Adjustment selection buttons */}

      <div
        className="adjustment-options-scroll"
        role="group"
        aria-label="Adjustment options"
      >
        <div className="adjustment-options">

          {adjustmentOptions.map((option) => {
            const Icon = option.icon;
            const isActive = activeOption.id === option.id;

            const optionValue = Number(
              adjustments[option.id] ?? 0
            );

            const hasValue =
              Number.isFinite(optionValue) &&
              optionValue !== 0;

            return (
              <button
                type="button"
                key={option.id}
                className={`adjustment-option ${
                  isActive ? "active" : ""
                }`}
                aria-pressed={isActive}
                onClick={() => {
                  if (
                    !isActive &&
                    typeof onSelectAdjustment === "function"
                  ) {
                    onSelectAdjustment(option.id);
                  }
                }}
              >
                <span className="adjustment-option-icon">
                  <Icon size={22} strokeWidth={1.8} />
                </span>

                <span className="adjustment-option-label">
                  {option.label}
                </span>

                <span
                  className={`adjustment-option-indicator ${
                    hasValue ? "has-value" : ""
                  }`}
                />
              </button>
            );
          })}

        </div>
      </div>

    </div>
  );
}

export default AdjustmentsPanel;
