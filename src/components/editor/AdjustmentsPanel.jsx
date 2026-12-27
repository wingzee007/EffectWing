
import {
  Sun,
  Contrast,
  Droplets,
  SlidersHorizontal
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
      !Number.isFinite(newValue) ||
      newValue === value ||
      typeof onChange !== "function"
    ) {
      return;
    }

    onChange(activeOption.id, newValue);
  };

  return (
    <div className="adjustments-panel">

      <div className="adjustment-slider-area">

        <div className="adjustment-value">
          <span>{activeOption.label}</span>
          <span>{value}</span>
        </div>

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

      </div>

      <div className="adjustment-options">

        {adjustmentOptions.map((option) => {
          const Icon = option.icon;
          const isActive = activeOption.id === option.id;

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
              <Icon size={34} strokeWidth={2} />
              <span>{option.label}</span>
            </button>
          );
        })}

      </div>

    </div>
  );
}

export default AdjustmentsPanel;
