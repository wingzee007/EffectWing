
import { renderLayerWithEffects } from "../../utils/effectsRenderer";

export default function useEditorCropActions({
  layers,
  selectedLayer,
  setLayers,
  setIsCropOpen,
  processedImageCacheRef
}) {
  // Prepare the image before opening crop mode
  const prepareLayerForCrop = async () => {
    const layer = layers.find(
      (item) => item.id === selectedLayer
    );

    if (!layer || layer.type === "text" || !layer.src) {
      return false;
    }

    try {
      const image = new Image();

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () =>
          reject(new Error("Unable to load the selected image."));

        image.src = layer.src;
      });

      const effects = Array.isArray(layer.effects)
        ? layer.effects
        : [];

      const adjustments =
        layer.adjustments &&
        typeof layer.adjustments === "object" &&
        !Array.isArray(layer.adjustments)
          ? layer.adjustments
          : {};

      const updatedImage = renderLayerWithEffects(
        image,
        effects,
        adjustments,
        {
          preview: false
        }
      );

      if (!updatedImage) {
        throw new Error("Unable to render the updated image.");
      }

      const updatedSrc = updatedImage.toDataURL("image/png");

      if (!updatedSrc || updatedSrc === "data:,") {
        throw new Error("Unable to save the updated image.");
      }

      setLayers((previousLayers) =>
        previousLayers.map((item) =>
          item.id === layer.id
            ? {
                ...item,
                src: updatedSrc,
                naturalWidth: updatedImage.width,
                naturalHeight: updatedImage.height,
                effects: [],
                adjustments: {}
              }
            : item
        )
      );

      processedImageCacheRef.current.delete(layer.id);

      return true;
    } catch (error) {
      console.error("Preparing image for crop failed:", error);

      alert(
        error.message ||
        "Unable to prepare the image for cropping."
      );

      return false;
    }
  };

  // Apply crop
  const handleApplyCrop = (result) => {
    if (
      !selectedLayer ||
      !result ||
      typeof result.src !== "string" ||
      !result.src ||
      !result.cropRect
    ) {
      return;
    }

    const { x, y, width, height } = result.cropRect;

    if (
      ![x, y, width, height].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      width <= 0 ||
      height <= 0 ||
      x + width > 1.0001 ||
      y + height > 1.0001 ||
      !Number.isFinite(result.naturalWidth) ||
      !Number.isFinite(result.naturalHeight) ||
      result.naturalWidth <= 0 ||
      result.naturalHeight <= 0
    ) {
      console.error("Invalid crop result.");
      return;
    }

    setLayers((previous) =>
      previous.map((layer) => {
        if (
          layer.id !== selectedLayer ||
          layer.type === "text" ||
          !layer.src ||
          ![
            layer.x,
            layer.y,
            layer.width,
            layer.height
          ].every(Number.isFinite) ||
          layer.width <= 0 ||
          layer.height <= 0
        ) {
          return layer;
        }

        const newWidth = layer.width * width;
        const newHeight = layer.height * height;

        const centerX = layer.x + layer.width / 2;
        const centerY = layer.y + layer.height / 2;

        let localOffsetX =
          (x + width / 2 - 0.5) * layer.width;

        let localOffsetY =
          (y + height / 2 - 0.5) * layer.height;

        if (layer.flipX) localOffsetX *= -1;
        if (layer.flipY) localOffsetY *= -1;

        const radians =
          (Number(layer.rotation) || 0) * Math.PI / 180;

        const rotatedOffsetX =
          localOffsetX * Math.cos(radians) -
          localOffsetY * Math.sin(radians);

        const rotatedOffsetY =
          localOffsetX * Math.sin(radians) +
          localOffsetY * Math.cos(radians);

        const newCenterX = centerX + rotatedOffsetX;
        const newCenterY = centerY + rotatedOffsetY;

        return {
          ...layer,
          src: result.src,
          naturalWidth: result.naturalWidth,
          naturalHeight: result.naturalHeight,
          width: newWidth,
          height: newHeight,
          x: newCenterX - newWidth / 2,
          y: newCenterY - newHeight / 2,
          effects: [],
          adjustments: {}
        };
      })
    );

    processedImageCacheRef.current.delete(selectedLayer);

    setIsCropOpen(false);
  };

  // Cancel crop
  const handleCancelCrop = () => {
    setIsCropOpen(false);
  };

  return {
    prepareLayerForCrop,
    handleApplyCrop,
    handleCancelCrop
  };
}
