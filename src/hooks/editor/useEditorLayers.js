
import { useCallback } from "react";

const createLayerId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `layer-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

const cloneLayerEffects = (effects) => {
  if (!Array.isArray(effects)) return [];

  return effects.map((effect) => {
    if (!effect || typeof effect !== "object") {
      return effect;
    }

    return {
      ...effect,
      settings:
        effect.settings &&
        typeof effect.settings === "object"
          ? Array.isArray(effect.settings)
            ? [...effect.settings]
            : { ...effect.settings }
          : {}
    };
  });
};

const cloneLayerAdjustments = (adjustments) => {
  if (
    !adjustments ||
    typeof adjustments !== "object"
  ) {
    return {};
  }

  return Array.isArray(adjustments)
    ? [...adjustments]
    : { ...adjustments };
};

export default function useEditorLayers({
  layers,
  selectedLayer,
  setLayers,
  setSelectedLayer
}) {
  // Select a layer.
  const handleSelectLayer = useCallback(
    (id) => {
      setSelectedLayer(id);
    },
    [setSelectedLayer]
  );

  // Reorder layers.
  const handleReorderLayers = useCallback(
    (draggedId, targetId) => {
      if (
        !draggedId ||
        !targetId ||
        draggedId === targetId
      ) {
        return;
      }

      setLayers((previous) => {
        if (!Array.isArray(previous)) return previous;

        const draggedIndex = previous.findIndex(
          (layer) => layer.id === draggedId
        );

        const targetIndex = previous.findIndex(
          (layer) => layer.id === targetId
        );

        if (
          draggedIndex === -1 ||
          targetIndex === -1
        ) {
          return previous;
        }

        const updatedLayers = [...previous];

        const [draggedLayer] = updatedLayers.splice(
          draggedIndex,
          1
        );

        const adjustedTargetIndex =
          draggedIndex < targetIndex
            ? targetIndex - 1
            : targetIndex;

        updatedLayers.splice(
          adjustedTargetIndex,
          0,
          draggedLayer
        );

        return updatedLayers;
      });
    },
    [setLayers]
  );

  // Toggle layer visibility.
  const handleToggleVisibility = useCallback(
    (id) => {
      if (!id) return;

      setLayers((previous) => {
        const index = previous.findIndex(
          (layer) => layer.id === id
        );

        if (index === -1) return previous;

        const updatedLayers = [...previous];

        updatedLayers[index] = {
          ...updatedLayers[index],
          visible: !updatedLayers[index].visible
        };

        return updatedLayers;
      });
    },
    [setLayers]
  );

  // Delete layer.
  const handleDeleteLayer = useCallback(
    (id) => {
      if (!id || !Array.isArray(layers)) return;

      const layerIndex = layers.findIndex(
        (layer) => layer.id === id
      );

      if (layerIndex === -1) return;

      const remainingLayers = layers.filter(
        (layer) => layer.id !== id
      );

      setLayers(remainingLayers);

      // Preserve selection unless the selected layer was deleted.
      if (selectedLayer === id) {
        const nextIndex = Math.min(
          layerIndex,
          remainingLayers.length - 1
        );

        setSelectedLayer(
          remainingLayers[nextIndex]?.id ?? null
        );
      }
    },
    [
      layers,
      selectedLayer,
      setLayers,
      setSelectedLayer
    ]
  );

  // Duplicate layer.
  const handleDuplicateLayer = useCallback(
    (id) => {
      if (!id || !Array.isArray(layers)) return;

      const sourceLayer = layers.find(
        (layer) => layer.id === id
      );

      if (!sourceLayer) return;

      const duplicatedLayer = {
        ...sourceLayer,

        id: createLayerId(),
        name: `${sourceLayer.name || "Layer"} Copy`,

        // Offset duplicate slightly from original.
        x: (Number(sourceLayer.x) || 0) + 30,
        y: (Number(sourceLayer.y) || 0) + 30,

        // Preserve image source reference.
        src: sourceLayer.src,

        effects: cloneLayerEffects(
          sourceLayer.effects
        ),

        adjustments: cloneLayerAdjustments(
          sourceLayer.adjustments
        )
      };

      setLayers((previous) => {
        const sourceIndex = previous.findIndex(
          (layer) => layer.id === id
        );

        if (sourceIndex === -1) return previous;

        const updated = [...previous];

        updated.splice(
          sourceIndex + 1,
          0,
          duplicatedLayer
        );

        return updated;
      });

      setSelectedLayer(duplicatedLayer.id);
    },
    [
      layers,
      setLayers,
      setSelectedLayer
    ]
  );

  // Update selected layer properties.
  const handleUpdateLayer = useCallback(
    (updates) => {
      if (
        !selectedLayer ||
        !updates ||
        typeof updates !== "object" ||
        Array.isArray(updates)
      ) {
        return;
      }

      const updateKeys = Object.keys(updates);

      if (updateKeys.length === 0) return;

      setLayers((previous) => {
        const index = previous.findIndex(
          (layer) => layer.id === selectedLayer
        );

        if (index === -1) return previous;

        const currentLayer = previous[index];

        const hasChanges = updateKeys.some(
          (key) => !Object.is(
            currentLayer[key],
            updates[key]
          )
        );

        if (!hasChanges) return previous;

        const updated = [...previous];

        updated[index] = {
          ...currentLayer,
          ...updates
        };

        return updated;
      });
    },
    [selectedLayer, setLayers]
  );

  return {
    handleSelectLayer,
    handleReorderLayers,
    handleToggleVisibility,
    handleDeleteLayer,
    handleDuplicateLayer,
    handleUpdateLayer
  };
}
