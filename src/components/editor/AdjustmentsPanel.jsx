
import {
  Sun,
  Contrast,
  Droplets,
  SlidersHorizontal,
  RotateCcw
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

  const handleSliderChange = (event) => {
    const newValue = Number(event.target.value);

    if (
      Number.isFinite(newValue) &&
      newValue !== value &&
      typeof onChange === "function"
    ) {
      onChange(activeOption.id, newValue);
    }
  };

  const handleReset = () => {
    if (value !== 0 && typeof onChange === "function") {
      onChange(activeOption.id, 0);
    }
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

        <div className="adjustment-slider-container">

          <span className="adjustment-slider-limit">-100</span>

          <input
            type="range"
            className="adjustment-slider"
            min={activeOption.min}
            max={activeOption.max}
            step={1}
            value={value}
            onChange={handleSliderChange}
            aria-label={`${activeOption.label} adjustment`}
          />

          <span className="adjustment-slider-limit">+100</span>

        </div>

        <div className="adjustment-slider-center">
          <span />
          <span>0</span>
          <span />
        </div>

      </div>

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
  );
}

export default AdjustmentsPanel;
