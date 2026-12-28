
export default function useEditorEffects({
  setLayers,
  selectedLayer
}) {
  const handleAddEffect = (effect) => {
    if (!selectedLayer || !effect || !effect.id) return;

    const newEffect = {
      ...effect,
      settings:
        effect.settings &&
        typeof effect.settings === "object" &&
        !Array.isArray(effect.settings)
          ? { ...effect.settings }
          : {}
    };

    setLayers((previous) => {
      let changed = false;

      const updated = previous.map((layer) => {
        if (
          layer.id !== selectedLayer ||
          layer.type === "text" ||
          !layer.src
        ) {
          return layer;
        }

        changed = true;

        return {
          ...layer,
          effects: [
            ...(Array.isArray(layer.effects)
              ? layer.effects
              : []),
            newEffect
          ]
        };
      });

      return changed ? updated : previous;
    });
  };

  const handleRemoveEffect = (effectId) => {
    if (!selectedLayer || !effectId) return;

    setLayers((previous) => {
      let changed = false;

      const updated = previous.map((layer) => {
        if (
          layer.id !== selectedLayer ||
          layer.type === "text" ||
          !layer.src
        ) {
          return layer;
        }

        const effects = Array.isArray(layer.effects)
          ? layer.effects
          : [];

        const filteredEffects = effects.filter(
          (effect) => effect && effect.id !== effectId
        );

        if (filteredEffects.length === effects.length) {
          return layer;
        }

        changed = true;

        return {
          ...layer,
          effects: filteredEffects
        };
      });

      return changed ? updated : previous;
    });
  };

  const handleToggleEffect = (effectId) => {
    if (!selectedLayer || !effectId) return;

    setLayers((previous) => {
      let changed = false;

      const updated = previous.map((layer) => {
        if (
          layer.id !== selectedLayer ||
          layer.type === "text" ||
          !layer.src
        ) {
          return layer;
        }

        const effects = Array.isArray(layer.effects)
          ? layer.effects
          : [];

        const effectExists = effects.some(
          (effect) => effect?.id === effectId
        );

        if (!effectExists) return layer;

        changed = true;

        return {
          ...layer,
          effects: effects.map((effect) =>
            effect?.id === effectId
              ? {
                  ...effect,
                  enabled: !effect.enabled
                }
              : effect
          )
        };
      });

      return changed ? updated : previous;
    });
  };

  const handleUpdateEffect = (
    effectId,
    settingKey,
    value
  ) => {
    if (
      !selectedLayer ||
      !effectId ||
      typeof settingKey !== "string" ||
      !settingKey.trim()
    ) {
      return;
    }

    setLayers((previous) => {
      let changed = false;

      const updated = previous.map((layer) => {
        if (
          layer.id !== selectedLayer ||
          layer.type === "text" ||
          !layer.src
        ) {
          return layer;
        }

        const effects = Array.isArray(layer.effects)
          ? layer.effects
          : [];

        const targetEffect = effects.find(
          (effect) => effect?.id === effectId
        );

        if (!targetEffect) return layer;

        const currentSettings =
          targetEffect.settings &&
          typeof targetEffect.settings === "object" &&
          !Array.isArray(targetEffect.settings)
            ? targetEffect.settings
            : {};

        if (currentSettings[settingKey] === value) {
          return layer;
        }

        changed = true;

        return {
          ...layer,
          effects: effects.map((effect) =>
            effect?.id === effectId
              ? {
                  ...effect,
                  settings: {
                    ...currentSettings,
                    [settingKey]: value
                  }
                }
              : effect
          )
        };
      });

      return changed ? updated : previous;
    });
  };

  return {
    handleAddEffect,
    handleRemoveEffect,
    handleToggleEffect,
    handleUpdateEffect
  };
}
