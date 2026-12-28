
export default function useEditorTextActions({
  canvasWidth,
  canvasHeight,
  setLayers,
  setSelectedLayer,
  setIsImagePanelOpen
}) {
  const handleAddText = () => {
    const newLayer = {
      id:
        globalThis.crypto?.randomUUID?.() ||
        `layer-${Date.now()}-${Math.random().toString(36).slice(2)}`,

      type: "text",
      name: "Text Layer",
      text: "Double-click to edit",

      visible: true,

      x: canvasWidth * 0.2,
      y: canvasHeight * 0.45,
      width: canvasWidth * 0.6,
      height: 140,

      rotation: 0,
      opacity: 1,
      flipX: false,
      flipY: false,

      fontFamily: "Arial",
      fontSize: 100,
      letterSpacing: 0,
      lineSpacing: 1.2,
      color: "#ffffff",
      textAlign: "center",
      bold: false,
      italic: false,

      backgroundEnabled: false,
      backgroundColor: "#000000",
      backgroundOpacity: 1,
      backgroundRadius: 12,

      outlineEnabled: false,
      outlineColor: "#000000",
      outlineWidth: 4,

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
  };

  return {
    handleAddText
  };
}
