
import { useEffect } from "react";
import { renderLayerWithEffects } from "../../utils/effectsRenderer";

const useEditorCanvas = ({
  canvasRef,
  layers,
  projectBackground,
  canvasWidth,
  canvasHeight,
  isAdjustmentsOpen,
  isEffectsOpen,
  isExportOpen,
  imageCacheRef,
  processedImageCacheRef,
  measureTextWithSpacing,
  drawTextWithSpacing
}) => {
  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    let cancelled = false;

    // Render into a temporary canvas first
    const stagingCanvas = document.createElement("canvas");

    stagingCanvas.width = canvasWidth;
    stagingCanvas.height = canvasHeight;

    const context = stagingCanvas.getContext("2d");

    if (!context) return;

    const drawCanvas = async () => {
      // Draw project background
      if (projectBackground !== "transparent") {
        context.fillStyle = projectBackground || "#ffffff";
        context.fillRect(0, 0, canvasWidth, canvasHeight);
      }

      // Draw all visible layers
      for (const layer of layers) {
        if (cancelled) return;
        if (!layer.visible) continue;

        // TEXT LAYER RENDERING
        if (layer.type === "text") {
          context.save();

          try {
            const opacity = Number(layer.opacity ?? 1);

            context.globalAlpha = Number.isFinite(opacity)
              ? Math.max(0, Math.min(1, opacity))
              : 1;

            const layerX = Number(layer.x) || 0;
            const layerY = Number(layer.y) || 0;
            const layerWidth = Number(layer.width) || 0;
            const layerHeight = Number(layer.height) || 0;

            if (layerWidth <= 0 || layerHeight <= 0) {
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

            const fontSize = Number(layer.fontSize) || 100;
            const letterSpacing = Number(layer.letterSpacing) || 0;

            const lineSpacing = Number(layer.lineSpacing);

            const safeLineSpacing =
              Number.isFinite(lineSpacing) && lineSpacing > 0
                ? lineSpacing
                : 1.2;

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

            const lineHeight = fontSize * safeLineSpacing;
            const totalHeight = lines.length * lineHeight;
            const startY = -totalHeight / 2;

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
          } finally {
            context.restore();
          }

          continue;
        }

        // IMAGE LAYER RENDERING
        if (!layer.src) continue;

        const layerX = Number(layer.x);
        const layerY = Number(layer.y);
        const layerWidth = Number(layer.width);
        const layerHeight = Number(layer.height);

        if (
          ![layerX, layerY, layerWidth, layerHeight].every(Number.isFinite) ||
          layerWidth <= 0 ||
          layerHeight <= 0
        ) {
          console.warn("Skipping invalid image layer:", layer.name);
          continue;
        }

        let image = imageCacheRef.current.get(layer.src);

        if (!image) {
          image = new Image();
          imageCacheRef.current.set(layer.src, image);

          const loadPromise = new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          });

          image.src = layer.src;

          await loadPromise;
        } else if (!image.complete) {
          await new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          });
        }

        if (cancelled) return;

        if (!image.naturalWidth || !image.naturalHeight) {
          console.warn("Skipping invalid image layer:", layer.name);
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

        if (
          cached?.processedImage &&
          cached.src === layer.src &&
          cached.effectsKey === effectsKey &&
          cached.adjustmentsKey === adjustmentsKey
        ) {
          processedImage = cached.processedImage;
        } else {
          try {
            const renderedImage = renderLayerWithEffects(
              image,
              effects,
              adjustments,
              {
                preview: true,
                maxDimension: 800
              }
            );

            if (renderedImage) {
              processedImage = renderedImage;

              processedImageCacheRef.current.set(layer.id, {
                src: layer.src,
                effectsKey,
                adjustmentsKey,
                processedImage,
                preview: true
              });
            } else {
              processedImage = image;
            }
          } catch (error) {
            console.error(
              "Effect rendering failed. Using original image:",
              layer.name,
              error
            );

            processedImage = image;
          }
        }

        if (cancelled) return;
        if (!processedImage) continue;

        context.save();

        try {
          const opacity = Number(layer.opacity ?? 1);

          context.globalAlpha = Number.isFinite(opacity)
            ? Math.max(0, Math.min(1, opacity))
            : 1;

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

      // Do not display outdated renders
      if (cancelled) return;

      // Update visible canvas only when rendering is complete
      if (
        canvas.width !== canvasWidth ||
        canvas.height !== canvasHeight
      ) {
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
      }

      const visibleContext = canvas.getContext("2d");

      if (!visibleContext) return;

      visibleContext.clearRect(0, 0, canvasWidth, canvasHeight);
      visibleContext.drawImage(stagingCanvas, 0, 0);
    };

    drawCanvas().catch((error) => {
      if (!cancelled) {
        console.error("Canvas rendering failed:", error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canvasRef,
    layers,
    projectBackground,
    canvasWidth,
    canvasHeight,
    isAdjustmentsOpen,
    isEffectsOpen,
    isExportOpen,
    imageCacheRef,
    processedImageCacheRef,
    measureTextWithSpacing,
    drawTextWithSpacing
  ]);
};

export default useEditorCanvas;
