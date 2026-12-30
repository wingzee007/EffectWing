
import { useCallback, useEffect, useRef, useState } from "react";

const MAX_HISTORY = 50;
const HISTORY_GROUP_DELAY = 500;

// Create lightweight snapshots without cloning image data.
const createLayerSnapshot = (layers) => {
  if (!Array.isArray(layers)) return [];

  return layers.map((layer) => {
    if (!layer || typeof layer !== "object") {
      return layer;
    }

    return {
      ...layer,

      // Preserve image source references.
      src: layer.src,

      // Copy effect data so history remains independent.
      effects: Array.isArray(layer.effects)
        ? layer.effects.map((effect) => {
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
                  : effect.settings
            };
          })
        : layer.effects,

      // Copy adjustment values.
      adjustments:
        layer.adjustments &&
        typeof layer.adjustments === "object"
          ? Array.isArray(layer.adjustments)
            ? [...layer.adjustments]
            : { ...layer.adjustments }
          : layer.adjustments
    };
  });
};

export default function useEditorHistory({
  layers,
  setLayers
}) {
  const [history, setHistory] = useState({
    past: [],
    future: []
  });

  const historyRef = useRef(history);
  const previousLayersRef = useRef(layers);

  const pendingHistoryRef = useRef(null);
  const historyTimerRef = useRef(null);
  const isRestoringHistoryRef = useRef(false);

  const updateHistory = useCallback((nextHistory) => {
    historyRef.current = nextHistory;
    setHistory(nextHistory);
  }, []);

  const clearHistoryTimer = useCallback(() => {
    if (historyTimerRef.current !== null) {
      clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    }
  }, []);

  // Track layer changes and group rapid edits.
  useEffect(() => {
    if (isRestoringHistoryRef.current) {
      previousLayersRef.current = layers;
      isRestoringHistoryRef.current = false;
      return;
    }

    if (layers === previousLayersRef.current) return;

    if (pendingHistoryRef.current === null) {
      pendingHistoryRef.current = createLayerSnapshot(
        previousLayersRef.current
      );

      // A new edit invalidates the redo branch.
      if (historyRef.current.future.length > 0) {
        updateHistory({
          ...historyRef.current,
          future: []
        });
      }
    }

    previousLayersRef.current = layers;

    clearHistoryTimer();

    historyTimerRef.current = setTimeout(() => {
      const snapshot = pendingHistoryRef.current;

      if (snapshot !== null) {
        const currentHistory = historyRef.current;

        updateHistory({
          past: [
            ...currentHistory.past,
            snapshot
          ].slice(-MAX_HISTORY),
          future: []
        });
      }

      pendingHistoryRef.current = null;
      historyTimerRef.current = null;
    }, HISTORY_GROUP_DELAY);
  }, [layers, clearHistoryTimer, updateHistory]);

  const handleUndo = useCallback(() => {
    clearHistoryTimer();

    const pendingSnapshot = pendingHistoryRef.current;
    pendingHistoryRef.current = null;

    const currentHistory = historyRef.current;

    // Include an uncommitted edit group before undoing.
    const past =
      pendingSnapshot !== null
        ? [
            ...currentHistory.past,
            pendingSnapshot
          ].slice(-MAX_HISTORY)
        : currentHistory.past;

    if (past.length === 0) return;

    const previousLayers = past[past.length - 1];

    const nextHistory = {
      past: past.slice(0, -1),
      future: [
        createLayerSnapshot(layers),
        ...currentHistory.future
      ].slice(0, MAX_HISTORY)
    };

    updateHistory(nextHistory);

    isRestoringHistoryRef.current = true;
    previousLayersRef.current = previousLayers;

    setLayers(previousLayers);
  }, [
    layers,
    setLayers,
    clearHistoryTimer,
    updateHistory
  ]);

  const handleRedo = useCallback(() => {
    clearHistoryTimer();

    const pendingSnapshot = pendingHistoryRef.current;

    // A pending edit means the redo branch is no longer valid.
    if (pendingSnapshot !== null) {
      pendingHistoryRef.current = null;

      const currentHistory = historyRef.current;

      updateHistory({
        past: [
          ...currentHistory.past,
          pendingSnapshot
        ].slice(-MAX_HISTORY),
        future: []
      });

      return;
    }

    const currentHistory = historyRef.current;

    if (currentHistory.future.length === 0) return;

    const nextLayers = currentHistory.future[0];

    const nextHistory = {
      past: [
        ...currentHistory.past,
        createLayerSnapshot(layers)
      ].slice(-MAX_HISTORY),
      future: currentHistory.future.slice(1)
    };

    updateHistory(nextHistory);

    isRestoringHistoryRef.current = true;
    previousLayersRef.current = nextLayers;

    setLayers(nextLayers);
  }, [
    layers,
    setLayers,
    clearHistoryTimer,
    updateHistory
  ]);

  // Clean up pending work when the hook unmounts.
  useEffect(() => {
    return () => {
      clearHistoryTimer();
      pendingHistoryRef.current = null;
    };
  }, [clearHistoryTimer]);

  return {
    history,
    handleUndo,
    handleRedo
  };
}
