
import { useCallback, useState } from "react";

// ========================================
// HELPERS
// ========================================

const isValidAdjustments = (adjustments) =>
  adjustments !== null &&
  typeof adjustments === "object" &&
  !Array.isArray(adjustments);

// ========================================
// MAIN HOOK
// ========================================

export default function useEditorAdjustments({
  setLayers,
  selectedLayer
}) {
  const [activeAdjustment, setActiveAdjustment] =
    useState("exposure");

  // ========================================
  // UPDATE ADJUSTMENT
  // ========================================

  const handleUpdateAdjustment = useCallback(
    (key, value) => {
      if (
        !selectedLayer ||
        typeof key !== "string" ||
        !key.trim() ||
        typeof setLayers !== "function"
      ) {
        return;
      }

      const adjustmentKey = key.trim();
      const numericValue = Number(value);

      if (!Number.isFinite(numericValue)) return;

      setLayers((previous) => {
        if (!Array.isArray(previous)) return previous;

        const layerIndex = previous.findIndex(
          (layer) =>
            layer &&
            typeof layer === "object" &&
            layer.id === selectedLayer &&
            layer.type !== "text"
        );

        if (layerIndex === -1) return previous;

        const currentLayer = previous[layerIndex];

        const currentAdjustments = isValidAdjustments(
          currentLayer.adjustments
        )
          ? currentLayer.adjustments
          : {};

        // Skip unchanged values.
        if (
          Object.is(
            currentAdjustments[adjustmentKey],
            numericValue
          )
        ) {
          return previous;
        }

        const updatedLayers = [...previous];

        updatedLayers[layerIndex] = {
          ...currentLayer,
          adjustments: {
            ...currentAdjustments,
            [adjustmentKey]: numericValue
          }
        };

        return updatedLayers;
      });
    },
    [selectedLayer, setLayers]
  );

  // ========================================
  // RETURN
  // ========================================

  return {
    activeAdjustment,
    setActiveAdjustment,
    handleUpdateAdjustment
  };
}