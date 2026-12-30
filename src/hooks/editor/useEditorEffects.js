
import { useCallback } from "react";

// ========================================
// HELPERS
// ========================================

const isValidSettings = (settings) =>
  settings !== null &&
  typeof settings === "object" &&
  !Array.isArray(settings);

const getEffects = (layer) =>
  Array.isArray(layer?.effects)
    ? layer.effects
    : [];

const isValidEffect = (effect) =>
  effect !== null &&
  typeof effect === "object" &&
  !Array.isArray(effect);

// ========================================
// MAIN HOOK
// ========================================

export default function useEditorEffects({
  setLayers,
  selectedLayer
}) {
  // ========================================
  // UPDATE SELECTED IMAGE LAYER
  // ========================================

  const updateSelectedImageLayer = useCallback(
    (updater) => {
      if (!selectedLayer) return;

      setLayers((previous) => {
        if (!Array.isArray(previous)) return previous;

        const layerIndex = previous.findIndex(
          (layer) =>
            layer?.id === selectedLayer &&
            layer.type !== "text" &&
            Boolean(layer.src)
        );

        if (layerIndex === -1) return previous;

        const currentLayer = previous[layerIndex];
        const updatedLayer = updater(currentLayer);

        if (
          !updatedLayer ||
          updatedLayer === currentLayer
        ) {
          return previous;
        }

        const updatedLayers = [...previous];

        updatedLayers[layerIndex] = updatedLayer;

        return updatedLayers;
      });
    },
    [selectedLayer, setLayers]
  );

  // ========================================
  // ADD EFFECT
  // ========================================

  const handleAddEffect = useCallback(
    (effect) => {
      if (
        !selectedLayer ||
        !isValidEffect(effect) ||
        !effect.id
      ) {
        return;
      }

      const newEffect = {
        ...effect,
        settings: isValidSettings(effect.settings)
          ? { ...effect.settings }
          : {}
      };

      updateSelectedImageLayer((layer) => ({
        ...layer,
        effects: [
          ...getEffects(layer),
          newEffect
        ]
      }));
    },
    [selectedLayer, updateSelectedImageLayer]
  );

  // ========================================
  // REMOVE EFFECT
  // ========================================

  const handleRemoveEffect = useCallback(
    (effectId) => {
      if (!selectedLayer || !effectId) return;

      updateSelectedImageLayer((layer) => {
        const effects = getEffects(layer);

        const filteredEffects = effects.filter(
          (effect) => effect?.id !== effectId
        );

        if (filteredEffects.length === effects.length) {
          return layer;
        }

        return {
          ...layer,
          effects: filteredEffects
        };
      });
    },
    [selectedLayer, updateSelectedImageLayer]
  );

  // ========================================
  // TOGGLE EFFECT
  // ========================================

  const handleToggleEffect = useCallback(
    (effectId) => {
      if (!selectedLayer || !effectId) return;

      updateSelectedImageLayer((layer) => {
        const effects = getEffects(layer);

        const effectIndex = effects.findIndex(
          (effect) =>
            isValidEffect(effect) &&
            effect.id === effectId
        );

        if (effectIndex === -1) return layer;

        const targetEffect = effects[effectIndex];

        const updatedEffects = [...effects];

        updatedEffects[effectIndex] = {
          ...targetEffect,
          enabled: !targetEffect.enabled
        };

        return {
          ...layer,
          effects: updatedEffects
        };
      });
    },
    [selectedLayer, updateSelectedImageLayer]
  );

  // ========================================
  // UPDATE EFFECT SETTING
  // ========================================

  const handleUpdateEffect = useCallback(
    (effectId, settingKey, value) => {
      if (
        !selectedLayer ||
        !effectId ||
        typeof settingKey !== "string" ||
        !settingKey.trim()
      ) {
        return;
      }

      updateSelectedImageLayer((layer) => {
        const effects = getEffects(layer);

        const effectIndex = effects.findIndex(
          (effect) =>
            isValidEffect(effect) &&
            effect.id === effectId
        );

        if (effectIndex === -1) return layer;

        const targetEffect = effects[effectIndex];

        const currentSettings = isValidSettings(
          targetEffect.settings
        )
          ? targetEffect.settings
          : {};

        if (
          Object.is(currentSettings[settingKey], value) &&
          isValidSettings(targetEffect.settings)
        ) {
          return layer;
        }

        const updatedEffects = [...effects];

        updatedEffects[effectIndex] = {
          ...targetEffect,
          settings: {
            ...currentSettings,
            [settingKey]: value
          }
        };

        return {
          ...layer,
          effects: updatedEffects
        };
      });
    },
    [selectedLayer, updateSelectedImageLayer]
  );

  // ========================================
  // RETURN HANDLERS
  // ========================================

  return {
    handleAddEffect,
    handleRemoveEffect,
    handleToggleEffect,
    handleUpdateEffect
  };
}