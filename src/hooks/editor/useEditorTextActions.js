
import { useCallback } from "react";

const createLayerId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `layer-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

export default function useEditorTextActions({
  canvasWidth,
  canvasHeight,
  setLayers,
  setSelectedLayer,
  setIsImagePanelOpen
}) {
  const handleAddText = useCallback(() => {
    const width = Number(canvasWidth);
    const height = Number(canvasHeight);

    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      console.error("Invalid canvas dimensions for text layer.");
      return;
    }

    const newLayer = {
      id: createLayerId(),

      type: "text",
      name: "Text Layer",
      text: "Double-click to edit",

      visible: true,

      x: width * 0.2,
      y: height * 0.45,
      width: width * 0.6,
      height: 140,

      rotation: 0,
      opacity: 1,
      flipX: false,
      flipY: false,

      // Typography
      fontFamily: "Arial",
      fontSize: 100,
      letterSpacing: 0,
      lineSpacing: 1.2,
      color: "#ffffff",
      textAlign: "center",
      bold: false,
      italic: false,

      // Text background
      backgroundEnabled: false,
      backgroundColor: "#000000",
      backgroundOpacity: 1,
      backgroundRadius: 12,

      // Text outline
      outlineEnabled: false,
      outlineColor: "#000000",
      outlineWidth: 4,

      // Text shadow
      shadowEnabled: false,
      shadowColor: "#000000",
      shadowBlur: 12,
      shadowOffsetX: 4,
      shadowOffsetY: 4
    };

    setLayers((previous) => [
      ...previous,
      newLayer
    ]);

    setSelectedLayer(newLayer.id);
    setIsImagePanelOpen(true);
  }, [
    canvasWidth,
    canvasHeight,
    setLayers,
    setSelectedLayer,
    setIsImagePanelOpen
  ]);

  return {
    handleAddText
  };
}