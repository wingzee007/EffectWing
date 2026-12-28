
export default function useEditorLayers({
  layers,
  selectedLayer,
  setLayers,
  setSelectedLayer
}) {
  // Select a layer
  const handleSelectLayer = (id) => {
    setSelectedLayer(id);
  };

  // Reorder layers
  const handleReorderLayers = (draggedId, targetId) => {
    if (draggedId === targetId) return;

    setLayers((previous) => {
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
  };

  // Toggle layer visibility
  const handleToggleVisibility = (id) => {
    setLayers((previous) =>
      previous.map((layer) =>
        layer.id === id
          ? {
              ...layer,
              visible: !layer.visible
            }
          : layer
      )
    );
  };

  // Delete layer
  const handleDeleteLayer = (id) => {
    if (!id) return;

    const layerIndex = layers.findIndex(
      (layer) => layer.id === id
    );

    if (layerIndex === -1) return;

    const remainingLayers = layers.filter(
      (layer) => layer.id !== id
    );

    setLayers(remainingLayers);

    // Select the nearest remaining layer if the deleted
    // layer was currently selected
    if (selectedLayer === id) {
      const nextIndex = Math.min(
        layerIndex,
        remainingLayers.length - 1
      );

      setSelectedLayer(
        remainingLayers[nextIndex]?.id ?? null
      );
    }
  };

  // Duplicate layer
  const handleDuplicateLayer = (id) => {
    const sourceLayer = layers.find(
      (layer) => layer.id === id
    );

    if (!sourceLayer) return;

    const newId =
      globalThis.crypto?.randomUUID?.() ??
      `layer-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const duplicatedLayer = {
      ...sourceLayer,

      id: newId,
      name: `${sourceLayer.name || "Layer"} Copy`,

      x: (Number(sourceLayer.x) || 0) + 30,
      y: (Number(sourceLayer.y) || 0) + 30,

      effects: Array.isArray(sourceLayer.effects)
        ? sourceLayer.effects.map((effect) => ({
            ...effect,
            settings:
              effect.settings &&
              typeof effect.settings === "object" &&
              !Array.isArray(effect.settings)
                ? { ...effect.settings }
                : {}
          }))
        : [],

      adjustments:
        sourceLayer.adjustments &&
        typeof sourceLayer.adjustments === "object" &&
        !Array.isArray(sourceLayer.adjustments)
          ? { ...sourceLayer.adjustments }
          : {}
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
  };

  // Update selected layer properties
  const handleUpdateLayer = (updates) => {
    if (
      !selectedLayer ||
      !updates ||
      typeof updates !== "object" ||
      Array.isArray(updates)
    ) {
      return;
    }

    setLayers((previous) =>
      previous.map((layer) =>
        layer.id === selectedLayer
          ? { ...layer, ...updates }
          : layer
      )
    );
  };

  return {
    handleSelectLayer,
    handleReorderLayers,
    handleToggleVisibility,
    handleDeleteLayer,
    handleDuplicateLayer,
    handleUpdateLayer
  };
}
