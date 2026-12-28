
import { useEffect, useRef, useState } from "react";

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

  // Track layer changes for Undo / Redo
  useEffect(() => {
    if (isRestoringHistoryRef.current) {
      previousLayersRef.current = layers;
      isRestoringHistoryRef.current = false;
      return;
    }

    if (layers === previousLayersRef.current) return;

    if (pendingHistoryRef.current === null) {
      pendingHistoryRef.current = JSON.parse(
        JSON.stringify(previousLayersRef.current)
      );

      if (historyRef.current.future.length > 0) {
        const nextHistory = {
          ...historyRef.current,
          future: []
        };

        historyRef.current = nextHistory;
        setHistory(nextHistory);
      }
    }

    previousLayersRef.current = layers;

    clearTimeout(historyTimerRef.current);

    historyTimerRef.current = setTimeout(() => {
      const snapshot = pendingHistoryRef.current;

      if (snapshot !== null) {
        const nextHistory = {
          past: [
            ...historyRef.current.past,
            snapshot
          ].slice(-50),
          future: []
        };

        historyRef.current = nextHistory;
        setHistory(nextHistory);
      }

      pendingHistoryRef.current = null;
      historyTimerRef.current = null;
    }, 500);
  }, [layers]);

  const handleUndo = () => {
    clearTimeout(historyTimerRef.current);
    historyTimerRef.current = null;

    const pendingSnapshot = pendingHistoryRef.current;
    pendingHistoryRef.current = null;

    const currentHistory = historyRef.current;

    const past =
      pendingSnapshot !== null
        ? [
            ...currentHistory.past,
            pendingSnapshot
          ].slice(-50)
        : currentHistory.past;

    if (past.length === 0) return;

    const currentLayers = layers;
    const previousLayers = past[past.length - 1];

    const nextHistory = {
      past: past.slice(0, -1),
      future: [
        currentLayers,
        ...currentHistory.future
      ].slice(0, 50)
    };

    historyRef.current = nextHistory;
    setHistory(nextHistory);

    isRestoringHistoryRef.current = true;
    previousLayersRef.current = previousLayers;

    setLayers(previousLayers);
  };

  const handleRedo = () => {
    clearTimeout(historyTimerRef.current);
    historyTimerRef.current = null;

    const pendingSnapshot = pendingHistoryRef.current;

    if (pendingSnapshot !== null) {
      pendingHistoryRef.current = null;

      const currentHistory = historyRef.current;

      const nextHistory = {
        past: [
          ...currentHistory.past,
          pendingSnapshot
        ].slice(-50),
        future: []
      };

      historyRef.current = nextHistory;
      setHistory(nextHistory);

      return;
    }

    const currentHistory = historyRef.current;

    if (currentHistory.future.length === 0) return;

    const currentLayers = layers;
    const nextLayers = currentHistory.future[0];

    const nextHistory = {
      past: [
        ...currentHistory.past,
        currentLayers
      ].slice(-50),
      future: currentHistory.future.slice(1)
    };

    historyRef.current = nextHistory;
    setHistory(nextHistory);

    isRestoringHistoryRef.current = true;
    previousLayersRef.current = nextLayers;

    setLayers(nextLayers);
  };

  // History cleanup
  useEffect(() => {
    return () => {
      clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    };
  }, []);

  return {
    history,
    handleUndo,
    handleRedo
  };
}
