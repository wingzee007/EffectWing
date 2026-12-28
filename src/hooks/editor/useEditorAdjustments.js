
import { useState } from "react";

export default function useEditorAdjustments({
  setLayers,
  selectedLayer
}) {
  const [activeAdjustment, setActiveAdjustment] = useState("exposure");

  const handleUpdateAdjustment = (key, value) => {
    if (!selectedLayer || !key) return;

    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) return;

    setLayers((previous) =>
      previous.map((layer) => {
        if (
          layer.id !== selectedLayer ||
          layer.type === "text"
        ) {
          return layer;
        }

        return {
          ...layer,
          adjustments: {
            ...(layer.adjustments || {}),
            [key]: numericValue
          }
        };
      })
    );
  };

  return {
    activeAdjustment,
    setActiveAdjustment,
    handleUpdateAdjustment
  };
}
