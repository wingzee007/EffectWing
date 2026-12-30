import { useCallback } from "react";

const isValidCropRect = (rect) => {
  if (!rect || typeof rect !== "object") return false;

  const { x, y, width, height } = rect;

  if (
    ![x, y, width, height].every(Number.isFinite)
  ) {
    return false;
  }

  return (
    x >= 0 &&
    y >= 0 &&
    width > 0 &&
    height > 0 &&
    x + width <= 1.0001 &&
    y + height <= 1.0001
  );
};

const isValidImageLayer = (layer) => {
  return Boolean(
    layer &&
    layer.type !== "text" &&
    layer.src &&
    [
      layer.x,
      layer.y,
      layer.width,
      layer.height
    ].every(Number.isFinite) &&
    layer.width > 0 &&
    layer.height > 0
  );
};

export default function useEditorCropActions({
  layers,
  selectedLayer,
  setLayers,
  setIsCropOpen,
  processedImageCacheRef
}) {
  // Validate the selected layer without modifying it.
  // Effects and adjustments remain untouched until Apply.
  const prepareLayerForCrop = useCallback(async () => {
    if (!Array.isArray(layers) || !selectedLayer) {
      return false;
    }

    const layer = layers.find(
      (item) => item.id === selectedLayer
    );

    return isValidImageLayer(layer);
  }, [layers, selectedLayer]);

  // Apply the final crop.
  const handleApplyCrop = useCallback(
    (result) => {
      if (
        !selectedLayer ||
        !result ||
        typeof result.src !== "string" ||
        !result.src ||
        !isValidCropRect(result.cropRect) ||
        !Number.isFinite(result.naturalWidth) ||
        !Number.isFinite(result.naturalHeight) ||
        result.naturalWidth <= 0 ||
        result.naturalHeight <= 0
      ) {
        console.error("Invalid crop result.");
        return;
      }

      const selectedLayerData = Array.isArray(layers)
        ? layers.find(
            (layer) => layer.id === selectedLayer
          )
        : null;

      if (!isValidImageLayer(selectedLayerData)) {
        console.error("Selected image layer is unavailable.");
        return;
      }

      const { x, y, width, height } = result.cropRect;

      const newWidth = selectedLayerData.width * width;
      const newHeight = selectedLayerData.height * height;

      const centerX =
        selectedLayerData.x +
        selectedLayerData.width / 2;

      const centerY =
        selectedLayerData.y +
        selectedLayerData.height / 2;

      // Calculate the crop offset relative to the layer center.
      let localOffsetX =
        (x + width / 2 - 0.5) *
        selectedLayerData.width;

      let localOffsetY =
        (y + height / 2 - 0.5) *
        selectedLayerData.height;

      // Account for horizontal and vertical flips.
      if (selectedLayerData.flipX) {
        localOffsetX *= -1;
      }

      if (selectedLayerData.flipY) {
        localOffsetY *= -1;
      }

      // Rotate the crop offset into canvas coordinates.
      const rotation =
        Number.isFinite(selectedLayerData.rotation)
          ? selectedLayerData.rotation
          : 0;

      const radians = rotation * Math.PI / 180;

      const cos = Math.cos(radians);
      const sin = Math.sin(radians);

      const rotatedOffsetX =
        localOffsetX * cos -
        localOffsetY * sin;

      const rotatedOffsetY =
        localOffsetX * sin +
        localOffsetY * cos;

      const newCenterX = centerX + rotatedOffsetX;
      const newCenterY = centerY + rotatedOffsetY;

      setLayers((previous) => {
        const index = previous.findIndex(
          (layer) => layer.id === selectedLayer
        );

        if (
          index === -1 ||
          !isValidImageLayer(previous[index])
        ) {
          return previous;
        }

        const updatedLayers = [...previous];

        updatedLayers[index] = {
          ...previous[index],

          src: result.src,

          naturalWidth: result.naturalWidth,
          naturalHeight: result.naturalHeight,

          width: newWidth,
          height: newHeight,

          x: newCenterX - newWidth / 2,
          y: newCenterY - newHeight / 2,

          // Cropping creates a new base image.
          effects: [],
          adjustments: {}
        };

        return updatedLayers;
      });

      // Invalidate the old processed image.
      const cache = processedImageCacheRef?.current;

      if (cache && typeof cache.delete === "function") {
        cache.delete(selectedLayer);
      }

      setIsCropOpen(false);
    },
    [
      layers,
      selectedLayer,
      setLayers,
      setIsCropOpen,
      processedImageCacheRef
    ]
  );

  // Cancel without changing the original layer.
  const handleCancelCrop = useCallback(() => {
    setIsCropOpen(false);
  }, [setIsCropOpen]);

  return {
    prepareLayerForCrop,
    handleApplyCrop,
    handleCancelCrop
  };
}
