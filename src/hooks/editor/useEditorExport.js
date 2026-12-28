
import { useState } from "react";
import { renderLayerWithEffects } from "../../utils/effectsRenderer";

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

  const handleExport = async () => {
    if (isExporting) return;

    setIsExporting(true);

    let outputCanvas = null;
    let downloadUrl = null;

    try {
      outputCanvas = document.createElement("canvas");

      const safeExportScale = Number(exportScale);

      if (
        !Number.isFinite(safeExportScale) ||
        safeExportScale <= 0
      ) {
        throw new Error("Invalid export scale.");
      }

      const outputWidth = Math.round(canvasWidth * safeExportScale);
      const outputHeight = Math.round(canvasHeight * safeExportScale);

      const maxExportPixels = 25_000_000;
      const maxExportDimension = 16384;

      if (
        !Number.isFinite(outputWidth) ||
        !Number.isFinite(outputHeight) ||
        outputWidth <= 0 ||
        outputHeight <= 0 ||
        outputWidth > maxExportDimension ||
        outputHeight > maxExportDimension ||
        outputWidth * outputHeight > maxExportPixels
      ) {
        throw new Error(
          "Export resolution is too large. Please choose a lower resolution."
        );
      }

      outputCanvas.width = outputWidth;
      outputCanvas.height = outputHeight;

      const context = outputCanvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to create export canvas.");
      }

      context.scale(safeExportScale, safeExportScale);

      const projectBackground = project?.background;

      if (
        exportFormat === "jpeg" ||
        projectBackground !== "transparent"
      ) {
        context.fillStyle =
          projectBackground === "transparent"
            ? "#ffffff"
            : projectBackground || "#ffffff";

        context.fillRect(0, 0, canvasWidth, canvasHeight);
      }

      // Draw all visible layers
      for (const layer of layers) {
        if (!layer.visible) continue;

        context.save();

        try {
          const opacity = Number(layer.opacity ?? 1);

          context.globalAlpha = Number.isFinite(opacity)
            ? Math.max(0, Math.min(1, opacity))
            : 1;

          const layerX = Number(layer.x);
          const layerY = Number(layer.y);
          const layerWidth = Number(layer.width);
          const layerHeight = Number(layer.height);

          if (
            ![layerX, layerY, layerWidth, layerHeight].every(
              Number.isFinite
            ) ||
            layerWidth <= 0 ||
            layerHeight <= 0
          ) {
            console.warn("Skipping invalid export layer:", layer.name);
            continue;
          }

          const centerX = layerX + layerWidth / 2;
          const centerY = layerY + layerHeight / 2;

          context.translate(centerX, centerY);

          context.rotate(
            (Number(layer.rotation) || 0) * Math.PI / 180
          );

          context.scale(
            layer.flipX ? -1 : 1,
            layer.flipY ? -1 : 1
          );

          // TEXT LAYER EXPORT
          if (layer.type === "text") {
            const fontSize = Number(layer.fontSize) || 100;

            const fontStyle = layer.italic ? "italic " : "";
            const fontWeight = layer.bold ? "bold " : "";

            context.font = `${fontStyle}${fontWeight}${fontSize}px ${layer.fontFamily || "Arial"}`;
            context.fillStyle = layer.color || "#ffffff";

            const textAlign = ["left", "center", "right"].includes(
              layer.textAlign
            )
              ? layer.textAlign
              : "center";

            context.textAlign = textAlign;
            context.textBaseline = "middle";

            const lines = String(layer.text ?? "").split("\n");

            const lineSpacing = Number(layer.lineSpacing);

            const safeLineSpacing =
              Number.isFinite(lineSpacing) && lineSpacing > 0
                ? lineSpacing
                : 1.2;

            const lineHeight = fontSize * safeLineSpacing;
            const totalHeight = lines.length * lineHeight;
            const startY = -totalHeight / 2;

            const letterSpacing = Number(layer.letterSpacing) || 0;

            const textX =
              textAlign === "left"
                ? -layerWidth / 2
                : textAlign === "right"
                  ? layerWidth / 2
                  : 0;

            // TEXT BACKGROUND
            if (layer.backgroundEnabled && lines.length > 0) {
              const padding = 16;

              const maxTextWidth = Math.max(
                0,
                ...lines.map((line) =>
                  measureTextWithSpacing(
                    context,
                    line,
                    letterSpacing
                  )
                )
              );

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

              const radius = Math.max(
                0,
                Math.min(
                  Number.isFinite(requestedRadius)
                    ? requestedRadius
                    : 12,
                  rectWidth / 2,
                  rectHeight / 2
                )
              );

              context.save();

              const backgroundOpacity = Number(
                layer.backgroundOpacity ?? 1
              );

              context.globalAlpha *= Number.isFinite(backgroundOpacity)
                ? Math.max(0, Math.min(1, backgroundOpacity))
                : 1;

              context.fillStyle = layer.backgroundColor || "#000000";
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
                const r = radius;

                context.moveTo(rectX + r, rectY);
                context.lineTo(rectX + rectWidth - r, rectY);

                context.quadraticCurveTo(
                  rectX + rectWidth,
                  rectY,
                  rectX + rectWidth,
                  rectY + r
                );

                context.lineTo(
                  rectX + rectWidth,
                  rectY + rectHeight - r
                );

                context.quadraticCurveTo(
                  rectX + rectWidth,
                  rectY + rectHeight,
                  rectX + rectWidth - r,
                  rectY + rectHeight
                );

                context.lineTo(rectX + r, rectY + rectHeight);

                context.quadraticCurveTo(
                  rectX,
                  rectY + rectHeight,
                  rectX,
                  rectY + rectHeight - r
                );

                context.lineTo(rectX, rectY + r);

                context.quadraticCurveTo(
                  rectX,
                  rectY,
                  rectX + r,
                  rectY
                );
              }

              context.closePath();
              context.fill();
              context.restore();
            }

            // TEXT OUTLINE AND SHADOW
            lines.forEach((line, index) => {
              const lineY =
                startY + index * lineHeight + lineHeight / 2;

              context.shadowColor = "transparent";
              context.shadowBlur = 0;
              context.shadowOffsetX = 0;
              context.shadowOffsetY = 0;

              if (
                layer.outlineEnabled &&
                Number(layer.outlineWidth ?? 4) > 0
              ) {
                context.strokeStyle = layer.outlineColor || "#000000";
                context.lineWidth = Number(layer.outlineWidth) || 4;
                context.lineJoin = "round";

                drawTextWithSpacing(
                  context,
                  "strokeText",
                  line,
                  textX,
                  lineY,
                  layerWidth,
                  letterSpacing,
                  textAlign
                );
              }

              if (layer.shadowEnabled) {
                context.shadowColor = layer.shadowColor || "#000000";
                context.shadowBlur = Number(layer.shadowBlur ?? 12);
                context.shadowOffsetX = Number(layer.shadowOffsetX ?? 4);
                context.shadowOffsetY = Number(layer.shadowOffsetY ?? 4);
              }

              drawTextWithSpacing(
                context,
                "fillText",
                line,
                textX,
                lineY,
                layerWidth,
                letterSpacing,
                textAlign
              );

              context.shadowColor = "transparent";
              context.shadowBlur = 0;
              context.shadowOffsetX = 0;
              context.shadowOffsetY = 0;
            });

            continue;
          }

          // IMAGE LAYER EXPORT
          if (!layer.src) continue;

          let image = imageCacheRef.current.get(layer.src);

          if (!image) {
            image = new Image();
            imageCacheRef.current.set(layer.src, image);

            await new Promise((resolve) => {
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
              image.src = layer.src;
            });
          } else if (!image.complete) {
            await new Promise((resolve) => {
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
            });
          }

          if (!image.naturalWidth || !image.naturalHeight) {
            console.warn("Skipping invalid export image:", layer.name);
            continue;
          }

          const effects = Array.isArray(layer.effects)
            ? layer.effects
            : [];

          const adjustments =
            layer.adjustments &&
            typeof layer.adjustments === "object"
              ? layer.adjustments
              : {};

          const effectsKey = JSON.stringify(effects);
          const adjustmentsKey = JSON.stringify(adjustments);

          const cached = processedImageCacheRef.current.get(layer.id);

          let processedImage;

          // Reuse only a cache entry explicitly marked as full resolution.
          if (
            cached?.processedImage &&
            cached.src === layer.src &&
            cached.effectsKey === effectsKey &&
            cached.adjustmentsKey === adjustmentsKey &&
            cached.preview === false
          ) {
            processedImage = cached.processedImage;
          } else {
            try {
              const renderedImage = renderLayerWithEffects(
                image,
                effects,
                adjustments,
                {
                  preview: false
                }
              );

              if (renderedImage) {
                processedImage = renderedImage;

                processedImageCacheRef.current.set(layer.id, {
                  src: layer.src,
                  effectsKey,
                  adjustmentsKey,
                  processedImage,
                  preview: false
                });
              } else {
                processedImage = image;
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

          if (!processedImage || !processedWidth || !processedHeight) {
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

      // Convert canvas to image blob
      const mimeType =
        exportFormat === "jpeg"
          ? "image/jpeg"
          : "image/png";

      const safeQuality = Math.max(
        0,
        Math.min(1, Number(exportQuality) || 0.92)
      );

      const blob = await new Promise((resolve, reject) => {
        outputCanvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(new Error("Image encoding failed."));
            }
          },
          mimeType,
          exportFormat === "jpeg" ? safeQuality : undefined
        );
      });

      // Download exported image
      downloadUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");

      const safeName = (
        project?.name || "EffectWing"
      ).replace(/[\\/:*?"<>|]/g, "_");

      link.download = `${safeName}.${exportFormat === "jpeg" ? "jpg" : "png"}`;
      link.href = downloadUrl;

      document.body.appendChild(link);
      link.click();
      link.remove();

      // Release download URL after browser has started downloading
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
          : error?.message || "Unable to export image. Please try again."
      );

    } finally {
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }

      if (outputCanvas) {
        outputCanvas.width = 0;
        outputCanvas.height = 0;
      }

      setIsExporting(false);
    }
  };

  return {
    isExporting,
    handleExport
  };
}
