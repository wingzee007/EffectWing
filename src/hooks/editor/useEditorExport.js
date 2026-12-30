
import { useRef, useState } from "react";
import { renderLayerWithEffects } from "../../utils/effectsRenderer";

const MAX_EXPORT_PIXELS = 25_000_000;
const MAX_EXPORT_DIMENSION = 16384;

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value));

// ========================================
// IMAGE LOADING
// ========================================

const loadImage = (src, imageCache) => {
  if (!src || typeof src !== "string") {
    return Promise.resolve(null);
  }

  let image = imageCache.get(src);

  if (image?.complete) {
    if (image.naturalWidth > 0) {
      return Promise.resolve(image);
    }

    imageCache.delete(src);
    image = null;
  }

  if (!image) {
    image = new Image();
    imageCache.set(src, image);
  }

  return new Promise((resolve) => {
    let settled = false;

    const finish = (success) => {
      if (settled) return;

      settled = true;

      image.removeEventListener("load", handleLoad);
      image.removeEventListener("error", handleError);

      if (success && image.naturalWidth > 0) {
        resolve(image);
      } else {
        if (imageCache.get(src) === image) {
          imageCache.delete(src);
        }

        resolve(null);
      }
    };

    const handleLoad = () => finish(true);
    const handleError = () => finish(false);

    image.addEventListener("load", handleLoad);
    image.addEventListener("error", handleError);

    // Handle an image that completed between the initial
    // cache check and listener registration.
    if (image.complete) {
      finish(image.naturalWidth > 0);
      return;
    }

    if (!image.src) {
      image.src = src;
    }
  });
};

// ========================================
// CACHE KEY
// ========================================

const createCacheKey = (value) => {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    // Do not allow malformed cache data to break export.
    return null;
  }
};

// ========================================
// TEXT HELPERS
// ========================================

const measureText = (
  context,
  text,
  letterSpacing,
  measureTextWithSpacing
) => {
  if (typeof measureTextWithSpacing === "function") {
    return measureTextWithSpacing(
      context,
      text,
      letterSpacing
    );
  }

  return context.measureText(text).width;
};

const drawText = (
  context,
  method,
  text,
  x,
  y,
  maxWidth,
  letterSpacing,
  textAlign,
  drawTextWithSpacing
) => {
  if (typeof drawTextWithSpacing === "function") {
    drawTextWithSpacing(
      context,
      method,
      text,
      x,
      y,
      maxWidth,
      letterSpacing,
      textAlign
    );

    return;
  }

  if (method === "strokeText") {
    context.strokeText(text, x, y, maxWidth);
  } else {
    context.fillText(text, x, y, maxWidth);
  }
};

// ========================================
// MAIN HOOK
// ========================================

export default function useEditorExport({
  project,
  layers,
  canvasWidth,
  canvasHeight,
  exportFormat,
  exportQuality,
  exportScale,
  imageCacheRef,
  processedImageCacheRef,
  measureTextWithSpacing,
  drawTextWithSpacing
}) {
  const [isExporting, setIsExporting] = useState(false);

  const exportLockRef = useRef(false);

  // ========================================
  // EXPORT
  // ========================================

  const handleExport = async () => {
    if (exportLockRef.current) return;

    exportLockRef.current = true;
    setIsExporting(true);

    let outputCanvas = null;
    let downloadUrl = null;

    try {
      // ========================================
      // VALIDATE INPUTS
      // ========================================

      const sourceWidth = Number(canvasWidth);
      const sourceHeight = Number(canvasHeight);
      const safeExportScale = Number(exportScale);

      if (
        !Number.isFinite(sourceWidth) ||
        !Number.isFinite(sourceHeight) ||
        sourceWidth <= 0 ||
        sourceHeight <= 0
      ) {
        throw new Error("Invalid canvas dimensions.");
      }

      if (
        !Number.isFinite(safeExportScale) ||
        safeExportScale <= 0
      ) {
        throw new Error("Invalid export scale.");
      }

      if (!Array.isArray(layers)) {
        throw new Error("Invalid project layers.");
      }

      const outputWidth = Math.round(
        sourceWidth * safeExportScale
      );

      const outputHeight = Math.round(
        sourceHeight * safeExportScale
      );

      if (
        !Number.isSafeInteger(outputWidth) ||
        !Number.isSafeInteger(outputHeight) ||
        outputWidth <= 0 ||
        outputHeight <= 0 ||
        outputWidth > MAX_EXPORT_DIMENSION ||
        outputHeight > MAX_EXPORT_DIMENSION ||
        outputWidth * outputHeight > MAX_EXPORT_PIXELS
      ) {
        throw new Error(
          "Export resolution is too large. Please choose a lower resolution."
        );
      }

      // ========================================
      // CREATE OUTPUT CANVAS
      // ========================================

      outputCanvas = document.createElement("canvas");

      outputCanvas.width = outputWidth;
      outputCanvas.height = outputHeight;

      const context = outputCanvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to create export canvas.");
      }

      context.scale(
        outputWidth / sourceWidth,
        outputHeight / sourceHeight
      );

      const format =
        exportFormat === "jpeg" ? "jpeg" : "png";

      const projectBackground = project?.background;

      if (
        format === "jpeg" ||
        projectBackground !== "transparent"
      ) {
        context.fillStyle =
          projectBackground === "transparent"
            ? "#ffffff"
            : projectBackground || "#ffffff";

        context.fillRect(
          0,
          0,
          sourceWidth,
          sourceHeight
        );
      }

      // ========================================
      // VALIDATE CACHES
      // ========================================

      const imageCache = imageCacheRef?.current;
      const processedCache =
        processedImageCacheRef?.current;

      if (
        !imageCache ||
        typeof imageCache.get !== "function" ||
        typeof imageCache.set !== "function" ||
        typeof imageCache.delete !== "function" ||
        !processedCache ||
        typeof processedCache.get !== "function" ||
        typeof processedCache.set !== "function"
      ) {
        throw new Error(
          "Export image cache is unavailable."
        );
      }

      // ========================================
      // EXPORT LAYERS
      // ========================================

      for (const layer of layers) {
        if (
          !layer ||
          typeof layer !== "object" ||
          !layer.visible
        ) {
          continue;
        }

        context.save();

        try {
          const opacity = Number(layer.opacity ?? 1);

          context.globalAlpha = Number.isFinite(opacity)
            ? clamp(opacity, 0, 1)
            : 1;

          const layerX = Number(layer.x);
          const layerY = Number(layer.y);
          const layerWidth = Number(layer.width);
          const layerHeight = Number(layer.height);

          if (
            ![
              layerX,
              layerY,
              layerWidth,
              layerHeight
            ].every(Number.isFinite) ||
            layerWidth <= 0 ||
            layerHeight <= 0
          ) {
            console.warn(
              "Skipping invalid export layer:",
              layer.name
            );

            continue;
          }

          const centerX = layerX + layerWidth / 2;
          const centerY = layerY + layerHeight / 2;

          context.translate(centerX, centerY);

          const rotation = Number(layer.rotation);

          context.rotate(
            (Number.isFinite(rotation) ? rotation : 0) *
              Math.PI /
              180
          );

          context.scale(
            layer.flipX ? -1 : 1,
            layer.flipY ? -1 : 1
          );

          // ========================================
          // TEXT LAYER
          // ========================================

          if (layer.type === "text") {
            const requestedFontSize = Number(layer.fontSize);

            const fontSize =
              Number.isFinite(requestedFontSize) &&
              requestedFontSize > 0
                ? requestedFontSize
                : 100;

            const fontStyle = layer.italic ? "italic " : "";
            const fontWeight = layer.bold ? "bold " : "";

            context.font =
              `${fontStyle}${fontWeight}${fontSize}px ` +
              `${layer.fontFamily || "Arial"}`;

            context.fillStyle = layer.color || "#ffffff";

            const textAlign = [
              "left",
              "center",
              "right"
            ].includes(layer.textAlign)
              ? layer.textAlign
              : "center";

            context.textAlign = textAlign;
            context.textBaseline = "middle";

            const lines = String(layer.text ?? "").split("\n");

            const lineSpacing = Number(layer.lineSpacing);

            const safeLineSpacing =
              Number.isFinite(lineSpacing) &&
              lineSpacing > 0
                ? lineSpacing
                : 1.2;

            const lineHeight = fontSize * safeLineSpacing;
            const totalHeight = lines.length * lineHeight;
            const startY = -totalHeight / 2;

            const requestedLetterSpacing = Number(
              layer.letterSpacing
            );

            const letterSpacing = Number.isFinite(
              requestedLetterSpacing
            )
              ? requestedLetterSpacing
              : 0;

            const textX =
              textAlign === "left"
                ? -layerWidth / 2
                : textAlign === "right"
                  ? layerWidth / 2
                  : 0;

            // TEXT BACKGROUND
            if (layer.backgroundEnabled && lines.length > 0) {
              const padding = 16;

              let maxTextWidth = 0;

              for (const line of lines) {
                const measuredWidth = measureText(
                  context,
                  line,
                  letterSpacing,
                  measureTextWithSpacing
                );

                if (Number.isFinite(measuredWidth)) {
                  maxTextWidth = Math.max(
                    maxTextWidth,
                    measuredWidth
                  );
                }
              }

              const backgroundX =
                textAlign === "left"
                  ? textX
                  : textAlign === "right"
                    ? textX - maxTextWidth
                    : textX - maxTextWidth / 2;

              const rectX = backgroundX - padding;
              const rectY = startY - padding;
              const rectWidth = maxTextWidth + padding * 2;
              const rectHeight = totalHeight + padding * 2;

              const requestedRadius = Number(
                layer.backgroundRadius ?? 12
              );

              const radius = clamp(
                Number.isFinite(requestedRadius)
                  ? requestedRadius
                  : 12,
                0,
                Math.min(rectWidth / 2, rectHeight / 2)
              );

              context.save();

              const backgroundOpacity = Number(
                layer.backgroundOpacity ?? 1
              );

              context.globalAlpha *=
                Number.isFinite(backgroundOpacity)
                  ? clamp(backgroundOpacity, 0, 1)
                  : 1;

              context.fillStyle =
                layer.backgroundColor || "#000000";

              context.beginPath();

              if (typeof context.roundRect === "function") {
                context.roundRect(
                  rectX,
                  rectY,
                  rectWidth,
                  rectHeight,
                  radius
                );
              } else {
                context.moveTo(rectX + radius, rectY);

                context.lineTo(
                  rectX + rectWidth - radius,
                  rectY
                );

                context.quadraticCurveTo(
                  rectX + rectWidth,
                  rectY,
                  rectX + rectWidth,
                  rectY + radius
                );

                context.lineTo(
                  rectX + rectWidth,
                  rectY + rectHeight - radius
                );

                context.quadraticCurveTo(
                  rectX + rectWidth,
                  rectY + rectHeight,
                  rectX + rectWidth - radius,
                  rectY + rectHeight
                );

                context.lineTo(
                  rectX + radius,
                  rectY + rectHeight
                );

                context.quadraticCurveTo(
                  rectX,
                  rectY + rectHeight,
                  rectX,
                  rectY + rectHeight - radius
                );

                context.lineTo(rectX, rectY + radius);

                context.quadraticCurveTo(
                  rectX,
                  rectY,
                  rectX + radius,
                  rectY
                );
              }

              context.closePath();
              context.fill();
              context.restore();
            }

            // TEXT OUTLINE AND SHADOW
            for (let index = 0; index < lines.length; index++) {
              const line = lines[index];

              const lineY =
                startY +
                index * lineHeight +
                lineHeight / 2;

              context.shadowColor = "transparent";
              context.shadowBlur = 0;
              context.shadowOffsetX = 0;
              context.shadowOffsetY = 0;

              const outlineWidth = Number(
                layer.outlineWidth ?? 4
              );

              if (
                layer.outlineEnabled &&
                Number.isFinite(outlineWidth) &&
                outlineWidth > 0
              ) {
                context.strokeStyle =
                  layer.outlineColor || "#000000";

                context.lineWidth = outlineWidth;
                context.lineJoin = "round";

                drawText(
                  context,
                  "strokeText",
                  line,
                  textX,
                  lineY,
                  layerWidth,
                  letterSpacing,
                  textAlign,
                  drawTextWithSpacing
                );
              }

              if (layer.shadowEnabled) {
                const shadowBlur = Number(layer.shadowBlur);
                const shadowX = Number(layer.shadowOffsetX);
                const shadowY = Number(layer.shadowOffsetY);

                context.shadowColor =
                  layer.shadowColor || "#000000";

                context.shadowBlur =
                  Number.isFinite(shadowBlur)
                    ? Math.max(0, shadowBlur)
                    : 12;

                context.shadowOffsetX =
                  Number.isFinite(shadowX) ? shadowX : 4;

                context.shadowOffsetY =
                  Number.isFinite(shadowY) ? shadowY : 4;
              }

              drawText(
                context,
                "fillText",
                line,
                textX,
                lineY,
                layerWidth,
                letterSpacing,
                textAlign,
                drawTextWithSpacing
              );

              context.shadowColor = "transparent";
              context.shadowBlur = 0;
              context.shadowOffsetX = 0;
              context.shadowOffsetY = 0;
            }

            continue;
          }

          // ========================================
          // IMAGE LAYER
          // ========================================

          if (typeof layer.src !== "string" || !layer.src) {
            continue;
          }

          const image = await loadImage(
            layer.src,
            imageCache
          );

          if (!image) {
            console.warn(
              "Skipping invalid export image:",
              layer.name
            );

            continue;
          }

          const effects = Array.isArray(layer.effects)
            ? layer.effects
            : [];

          const adjustments =
            layer.adjustments &&
            typeof layer.adjustments === "object" &&
            !Array.isArray(layer.adjustments)
              ? layer.adjustments
              : {};

          const effectsKey = createCacheKey(effects);
          const adjustmentsKey = createCacheKey(adjustments);

          const cached = processedCache.get(layer.id);

          let processedImage = null;

          // Reuse matching full-resolution results.
          if (
            effectsKey !== null &&
            adjustmentsKey !== null &&
            cached?.processedImage &&
            cached.src === layer.src &&
            cached.effectsKey === effectsKey &&
            cached.adjustmentsKey === adjustmentsKey &&
            cached.preview === false
          ) {
            processedImage = cached.processedImage;
          } else {
            try {
              processedImage = renderLayerWithEffects(
                image,
                effects,
                adjustments,
                {
                  preview: false
                }
              );

              if (!processedImage) {
                processedImage = image;
              } else if (
                effectsKey !== null &&
                adjustmentsKey !== null &&
                layer.id != null
              ) {
                processedCache.set(layer.id, {
                  src: layer.src,
                  effectsKey,
                  adjustmentsKey,
                  processedImage,
                  preview: false
                });
              }
            } catch (error) {
              console.error(
                "Effect rendering failed during export:",
                layer.name,
                error
              );

              processedImage = image;
            }
          }

          const processedWidth =
            processedImage?.naturalWidth ||
            processedImage?.width ||
            0;

          const processedHeight =
            processedImage?.naturalHeight ||
            processedImage?.height ||
            0;

          if (
            !processedImage ||
            !processedWidth ||
            !processedHeight
          ) {
            console.warn(
              "Skipping invalid processed image:",
              layer.name
            );

            continue;
          }

          context.drawImage(
            processedImage,
            -layerWidth / 2,
            -layerHeight / 2,
            layerWidth,
            layerHeight
          );
        } finally {
          context.restore();
        }
      }

      // ========================================
      // ENCODE IMAGE
      // ========================================

      const mimeType =
        format === "jpeg"
          ? "image/jpeg"
          : "image/png";

      const requestedQuality = Number(exportQuality);

      const safeQuality = Number.isFinite(requestedQuality)
        ? clamp(requestedQuality, 0, 1)
        : 0.92;

      const blob = await new Promise((resolve, reject) => {
        outputCanvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error("Image encoding failed.")
              );
            }
          },
          mimeType,
          format === "jpeg" ? safeQuality : undefined
        );
      });

      // ========================================
      // DOWNLOAD
      // ========================================

      downloadUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");

      const safeName = String(
        project?.name || "EffectWing"
      ).replace(/[\\/:*?"<>|]/g, "_");

      link.download =
        `${safeName}.${format === "jpeg" ? "jpg" : "png"}`;

      link.href = downloadUrl;

      document.body.appendChild(link);
      link.click();
      link.remove();

      const urlToRelease = downloadUrl;
      downloadUrl = null;

      setTimeout(() => {
        URL.revokeObjectURL(urlToRelease);
      }, 1000);

    } catch (error) {
      console.error("Image export failed:", error);

      alert(
        error?.message?.includes("tainted")
          ? "Export failed because an image could not be accessed safely. Please re-import that image and try again."
          : error?.message ||
            "Unable to export image. Please try again."
      );

    } finally {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }

      if (outputCanvas) {
        outputCanvas.width = 0;
        outputCanvas.height = 0;
      }

      exportLockRef.current = false;
      setIsExporting(false);
    }
  };

  return {
    isExporting,
    handleExport
  };
}