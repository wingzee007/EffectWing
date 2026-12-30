
import { useEffect, useRef } from "react";
import { renderLayerWithEffects } from "../../utils/effectsRenderer";

const EMPTY_EFFECTS = [];
const EMPTY_ADJUSTMENTS = {};
const EMPTY_LAYERS = [];

const PREVIEW_MAX_DIMENSION = 800;

// ========================================
// IMAGE LOADING
// ========================================

const waitForImage = (image) => {
  if (image.complete) {
    return Promise.resolve(
      image.naturalWidth > 0 && image.naturalHeight > 0
        ? image
        : null
    );
  }

  return new Promise((resolve) => {
    let settled = false;

    const finish = () => {
      if (settled) return;

      settled = true;

      image.removeEventListener("load", handleLoad);
      image.removeEventListener("error", handleError);

      resolve(
        image.naturalWidth > 0 && image.naturalHeight > 0
          ? image
          : null
      );
    };

    const handleLoad = () => finish();
    const handleError = () => finish();

    image.addEventListener("load", handleLoad);
    image.addEventListener("error", handleError);

    // Handle completion between the initial check
    // and event listener registration.
    if (image.complete) {
      finish();
    }
  });
};

const getCachedImage = async (src, imageCache) => {
  if (typeof src !== "string" || !src) return null;

  let image = imageCache.get(src);

  if (image?.complete) {
    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      return image;
    }

    imageCache.delete(src);
    image = null;
  }

  if (!image) {
    image = new Image();
    imageCache.set(src, image);

    try {
      image.src = src;
    } catch {
      if (imageCache.get(src) === image) {
        imageCache.delete(src);
      }

      return null;
    }
  }

  const loadedImage = await waitForImage(image);

  if (!loadedImage && imageCache.get(src) === image) {
    imageCache.delete(src);
  }

  return loadedImage;
};

// ========================================
// VALUE HELPERS
// ========================================

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value));

const getOpacity = (value) => {
  const opacity = Number(value ?? 1);

  return Number.isFinite(opacity)
    ? clamp(opacity, 0, 1)
    : 1;
};

const getRotation = (value) => {
  const rotation = Number(value);

  return Number.isFinite(rotation) ? rotation : 0;
};

const isValidDimensions = (width, height) =>
  Number.isFinite(width) &&
  Number.isFinite(height) &&
  width > 0 &&
  height > 0;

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
    const result = measureTextWithSpacing(
      context,
      text,
      letterSpacing
    );

    if (Number.isFinite(result)) return result;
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
// TEXT LAYER RENDERING
// ========================================

const drawTextLayer = (
  context,
  layer,
  measureTextWithSpacing,
  drawTextWithSpacing
) => {
  context.save();

  try {
    context.globalAlpha = getOpacity(layer.opacity);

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
      return;
    }

    const centerX = layerX + layerWidth / 2;
    const centerY = layerY + layerHeight / 2;

    context.translate(centerX, centerY);

    context.rotate(
      getRotation(layer.rotation) * Math.PI / 180
    );

    context.scale(
      layer.flipX ? -1 : 1,
      layer.flipY ? -1 : 1
    );

    const requestedFontSize = Number(layer.fontSize);

    const fontSize =
      Number.isFinite(requestedFontSize) &&
      requestedFontSize > 0
        ? requestedFontSize
        : 100;

    const requestedLetterSpacing = Number(layer.letterSpacing);

    const letterSpacing = Number.isFinite(requestedLetterSpacing)
      ? requestedLetterSpacing
      : 0;

    const lineSpacing = Number(layer.lineSpacing);

    const safeLineSpacing =
      Number.isFinite(lineSpacing) && lineSpacing > 0
        ? lineSpacing
        : 1.2;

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

    const lineHeight = fontSize * safeLineSpacing;
    const totalHeight = lines.length * lineHeight;
    const startY = -totalHeight / 2;

    const textX =
      textAlign === "left"
        ? -layerWidth / 2
        : textAlign === "right"
          ? layerWidth / 2
          : 0;

    // ========================================
    // TEXT BACKGROUND
    // ========================================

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

      try {
        context.globalAlpha *= getOpacity(
          layer.backgroundOpacity
        );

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
      } finally {
        context.restore();
      }
    }

    // ========================================
    // TEXT OUTLINE AND SHADOW
    // ========================================

    const outlineWidth = Number(layer.outlineWidth ?? 4);

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];

      const lineY =
        startY + index * lineHeight + lineHeight / 2;

      context.shadowColor = "transparent";
      context.shadowBlur = 0;
      context.shadowOffsetX = 0;
      context.shadowOffsetY = 0;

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
  } finally {
    context.restore();
  }
};

// ========================================
// IMAGE LAYER RENDERING
// ========================================

const renderImageLayer = async ({
  context,
  layer,
  imageCache,
  processedImageCache,
  isCancelled
}) => {
  if (
    typeof layer.src !== "string" ||
    !layer.src ||
    isCancelled()
  ) {
    return;
  }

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
      "Skipping invalid image layer:",
      layer.name
    );

    return;
  }

  const image = await getCachedImage(
    layer.src,
    imageCache
  );

  if (isCancelled()) return;

  if (!image) {
    console.warn(
      "Skipping invalid image layer:",
      layer.name
    );

    return;
  }

  const effects = Array.isArray(layer.effects)
    ? layer.effects
    : EMPTY_EFFECTS;

  const adjustments =
    layer.adjustments &&
    typeof layer.adjustments === "object" &&
    !Array.isArray(layer.adjustments)
      ? layer.adjustments
      : EMPTY_ADJUSTMENTS;

  const cached = processedImageCache.get(layer.id);

  let processedImage = null;
  let effectsKey = null;
  let adjustmentsKey = null;

  // ========================================
  // CHECK PROCESSED IMAGE CACHE
  // ========================================

  let cacheMatches = false;

  if (
    cached?.processedImage &&
    cached.src === layer.src
  ) {
    if (
      cached.effects === effects &&
      cached.adjustments === adjustments
    ) {
      cacheMatches = true;
    } else {
      try {
        effectsKey = JSON.stringify(effects);
        adjustmentsKey = JSON.stringify(adjustments);

        cacheMatches =
          cached.effectsKey === effectsKey &&
          cached.adjustmentsKey === adjustmentsKey;
      } catch {
        cacheMatches = false;
      }
    }
  }

  if (cacheMatches) {
    processedImage = cached.processedImage;

    // Refresh references for faster future cache checks.
    if (
      cached.effects !== effects ||
      cached.adjustments !== adjustments
    ) {
      processedImageCache.set(layer.id, {
        ...cached,
        effects,
        adjustments,
        effectsKey,
        adjustmentsKey
      });
    }
  } else {
    // ========================================
    // RENDER EFFECTS
    // ========================================

    try {
      try {
        effectsKey = JSON.stringify(effects);
        adjustmentsKey = JSON.stringify(adjustments);
      } catch {
        effectsKey = null;
        adjustmentsKey = null;
      }

      processedImage = renderLayerWithEffects(
        image,
        effects,
        adjustments,
        {
          preview: true,
          maxDimension: PREVIEW_MAX_DIMENSION
        }
      );

      if (isCancelled()) return;

      if (!processedImage) {
        processedImage = image;
      } else if (
        layer.id != null &&
        effectsKey !== null &&
        adjustmentsKey !== null
      ) {
        processedImageCache.set(layer.id, {
          src: layer.src,
          effects,
          adjustments,
          effectsKey,
          adjustmentsKey,
          processedImage,
          preview: true
        });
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

  if (!processedImage || isCancelled()) return;

  // ========================================
  // DRAW IMAGE
  // ========================================

  context.save();

  try {
    context.globalAlpha = getOpacity(layer.opacity);

    const centerX = layerX + layerWidth / 2;
    const centerY = layerY + layerHeight / 2;

    context.translate(centerX, centerY);

    context.rotate(
      getRotation(layer.rotation) * Math.PI / 180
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
};

// ========================================
// MAIN CANVAS HOOK
// ========================================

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
  const stagingCanvasRef = useRef(null);
  const activeRenderRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef?.current;

    if (!canvas) return;

    const width = Number(canvasWidth);
    const height = Number(canvasHeight);

    if (!isValidDimensions(width, height)) return;

    const currentLayers = Array.isArray(layers)
      ? layers
      : EMPTY_LAYERS;

    // ========================================
    // CREATE RENDER TOKEN
    // ========================================

    const previousRender = activeRenderRef.current;

    const renderToken = {
      running: true,
      cancelled: false
    };

    activeRenderRef.current = renderToken;

    const isCancelled = () =>
      renderToken.cancelled ||
      activeRenderRef.current !== renderToken;

    // ========================================
    // GET SAFE STAGING CANVAS
    // ========================================

    // Never reuse a canvas while an earlier render
    // may still be drawing into it.
    const stagingCanvas = previousRender?.running
      ? document.createElement("canvas")
      : stagingCanvasRef.current ||
        document.createElement("canvas");

    stagingCanvasRef.current = stagingCanvas;

    if (
      stagingCanvas.width !== width ||
      stagingCanvas.height !== height
    ) {
      stagingCanvas.width = width;
      stagingCanvas.height = height;
    }

    const context = stagingCanvas.getContext("2d");

    if (!context) {
      renderToken.running = false;
      return;
    }

    context.clearRect(0, 0, width, height);

    // Use safe cache instances even if a reference
    // is temporarily unavailable.
    const imageCache =
      imageCacheRef?.current instanceof Map
        ? imageCacheRef.current
        : new Map();

    const processedImageCache =
      processedImageCacheRef?.current instanceof Map
        ? processedImageCacheRef.current
        : new Map();

    // ========================================
    // RENDER CANVAS
    // ========================================

    const drawCanvas = async () => {
      try {
        if (isCancelled()) return;

        // PROJECT BACKGROUND
        if (projectBackground !== "transparent") {
          context.fillStyle =
            projectBackground || "#ffffff";

          context.fillRect(0, 0, width, height);
        }

        // ========================================
        // DRAW LAYERS IN ORDER
        // ========================================

        for (const layer of currentLayers) {
          if (isCancelled()) return;

          if (
            !layer ||
            typeof layer !== "object" ||
            !layer.visible
          ) {
            continue;
          }

          if (layer.type === "text") {
            try {
              drawTextLayer(
                context,
                layer,
                measureTextWithSpacing,
                drawTextWithSpacing
              );
            } catch (error) {
              console.error(
                "Unable to render text layer:",
                layer.name,
                error
              );
            }

            continue;
          }

          if (!layer.src) continue;

          try {
            await renderImageLayer({
              context,
              layer,
              imageCache,
              processedImageCache,
              isCancelled
            });
          } catch (error) {
            if (!isCancelled()) {
              console.error(
                "Unable to render image layer:",
                layer.name,
                error
              );
            }
          }

          if (isCancelled()) return;
        }

        // ========================================
        // COMMIT COMPLETED RENDER
        // ========================================

       if (isCancelled()) return;

        const targetCanvas = canvasRef.current;

        if (!targetCanvas) return;

        if (
          targetCanvas.width !== width ||
          targetCanvas.height !== height
        ) {
          targetCanvas.width = width;
          targetCanvas.height = height;
        }

        if (isCancelled()) return;

        const visibleContext = canvas.getContext("2d");

        if (!visibleContext || isCancelled()) return;

        visibleContext.clearRect(0, 0, width, height);

        visibleContext.drawImage(
          stagingCanvas,
          0,
          0
        );
      } finally {
        renderToken.running = false;
      }
    };

    drawCanvas().catch((error) => {
      if (!isCancelled()) {
        console.error(
          "Canvas rendering failed:",
          error
        );
      }

      renderToken.running = false;
    });

    // ========================================
    // CLEANUP
    // ========================================

    return () => {
      renderToken.cancelled = true;

      // Do not mark the render as finished here.
      // Its asynchronous work may still be pending.
      // The next render will therefore allocate a
      // separate staging canvas when necessary.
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