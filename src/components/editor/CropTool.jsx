
import { useEffect, useRef, useState } from "react";
import { X, Check, RotateCcw, Crop } from "lucide-react";
import { renderLayerWithEffects } from "../../utils/effectsRenderer";

const PRESETS = [
  { label: "Freeform", value: "freeform" },
  { label: "Original", value: "original" },
  { label: "1:1", value: "square" },
  { label: "4:5", value: "4:5" },
  { label: "3:4", value: "3:4" },
  { label: "16:9", value: "16:9" },
  { label: "9:16", value: "9:16" },
  { label: "Custom", value: "custom" }
];

function CropTool({ layer, onApply, onCancel }) {
  const viewportRef = useRef(null);
  const dragRef = useRef(null);

  const [mode, setMode] = useState("freeform");
  const [customWidth, setCustomWidth] = useState("1080");
  const [customHeight, setCustomHeight] = useState("1350");

  const [crop, setCrop] = useState({
    x: 0.05,
    y: 0.05,
    width: 0.9,
    height: 0.9
  });

  const [imageAspect, setImageAspect] = useState(1);
  const [processing, setProcessing] = useState(false);

  const previewCanvasRef = useRef(null);

const [sourceImage, setSourceImage] = useState(null);
const [sourceReady, setSourceReady] = useState(false);


  const calculateCrop = (ratio) => {
    if (
      !Number.isFinite(ratio) ||
      ratio <= 0 ||
      !Number.isFinite(imageAspect) ||
      imageAspect <= 0
    ) {
      return null;
    }

    const normalizedRatio = ratio / imageAspect;

    let width = 0.9;
    let height = width / normalizedRatio;

    if (height > 0.9) {
      height = 0.9;
      width = height * normalizedRatio;
    }

    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      return null;
    }

    return {
      x: (1 - width) / 2,
      y: (1 - height) / 2,
      width,
      height
    };
  };

  const getAspectRatio = () => {
    if (mode === "freeform") return null;

    let ratio = null;

    if (mode === "original") {
      ratio = imageAspect;
    } else if (mode === "square") {
      ratio = 1;
    } else if (mode === "custom") {
      const w = Number(customWidth);
      const h = Number(customHeight);

      if (
        Number.isFinite(w) &&
        Number.isFinite(h) &&
        w > 0 &&
        h > 0
      ) {
        ratio = w / h;
      }
    } else {
      const [w, h] = mode.split(":").map(Number);

      if (
        Number.isFinite(w) &&
        Number.isFinite(h) &&
        w > 0 &&
        h > 0
      ) {
        ratio = w / h;
      }
    }

    return (
      Number.isFinite(ratio) &&
      ratio > 0 &&
      Number.isFinite(imageAspect) &&
      imageAspect > 0
    ) ? ratio : null;
  };


useEffect(() => {
  if (!layer?.src) return;

  let cancelled = false;

  const loadProcessedImage = async () => {
    setSourceReady(false);
    setSourceImage(null);

    try {
      const image = new Image();

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () =>
          reject(new Error("Unable to load crop source image."));

        image.src = layer.src;
      });

      if (!image.naturalWidth || !image.naturalHeight) {
        throw new Error("Invalid source image dimensions.");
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

      // Render a lightweight preview only.
      // The original layer is never modified here.
      const processedImage = renderLayerWithEffects(
        image,
        effects,
        adjustments,
        {
          preview: true,
          maxDimension: 560
        }
      );

      if (!processedImage) {
        throw new Error("Unable to process the crop preview.");
      }

      if (cancelled) return;

      setSourceImage(processedImage);

      setImageAspect(
        processedImage.width / processedImage.height
      );

      setSourceReady(true);
    } catch (error) {
      console.error("Crop source processing failed:", error);

      if (!cancelled) {
        alert(
          error.message ||
          "Unable to prepare the crop preview."
        );
      }
    }
  };

  loadProcessedImage();

  return () => {
    cancelled = true;
  };
}, [
  layer?.src,
  layer?.effects,
  layer?.adjustments
]);


useEffect(() => {
  const canvas = previewCanvasRef.current;

  if (!canvas || !sourceImage || !sourceReady) return;

  const maxDimension = 560;
  const scale = Math.min(
    maxDimension / sourceImage.width,
    maxDimension / sourceImage.height
  );

  canvas.width = Math.max(
    1,
    Math.round(sourceImage.width * scale)
  );

  canvas.height = Math.max(
    1,
    Math.round(sourceImage.height * scale)
  );

  const context = canvas.getContext("2d");

  if (!context) return;

  context.clearRect(0, 0, canvas.width, canvas.height);

  context.drawImage(
    sourceImage,
    0,
    0,
    canvas.width,
    canvas.height
  );
}, [sourceImage, sourceReady]);

  

const handleModeChange = (nextMode) => {
  setMode(nextMode);

  if (nextMode === "freeform") return;

  let ratio = null;

  if (nextMode === "original") {
    ratio = imageAspect;
  } else if (nextMode === "square") {
    ratio = 1;
  } else if (nextMode === "custom") {
    const w = Number(customWidth);
    const h = Number(customHeight);

    if (w > 0 && h > 0) {
      ratio = w / h;
    }
  } else {
    const [w, h] = nextMode.split(":").map(Number);

    if (w > 0 && h > 0) {
      ratio = w / h;
    }
  }

  const nextCrop = calculateCrop(ratio);

  if (nextCrop) {
    setCrop(nextCrop);
  }
};
const handlePointerDown = (event) => {
const viewport = viewportRef.current;
if (!viewport) return;

const bounds = viewport.getBoundingClientRect();

if (bounds.width <= 0 || bounds.height <= 0) return;

    const handle = event.target.dataset.handle || "move";

    dragRef.current = {
      handle,
      startX: event.clientX,
      startY: event.clientY,
      startCrop: { ...crop },
      bounds
    };

    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;

    const dx =
      (event.clientX - drag.startX) / drag.bounds.width;

    const dy =
      (event.clientY - drag.startY) / drag.bounds.height;

    const original = drag.startCrop;
    const minSize = 0.03;

    if (drag.handle === "move") {
      setCrop({
        ...original,
        x: Math.max(
          0,
          Math.min(1 - original.width, original.x + dx)
        ),
        y: Math.max(
          0,
          Math.min(1 - original.height, original.y + dy)
        )
      });

      return;
    }

    let left = original.x;
    let right = original.x + original.width;
    let top = original.y;
    let bottom = original.y + original.height;

    if (drag.handle.includes("w")) {
      left = Math.max(0, Math.min(right - minSize, left + dx));
    }

    if (drag.handle.includes("e")) {
      right = Math.min(1, Math.max(left + minSize, right + dx));
    }

    if (drag.handle.includes("n")) {
      top = Math.max(0, Math.min(bottom - minSize, top + dy));
    }

    if (drag.handle.includes("s")) {
      bottom = Math.min(1, Math.max(top + minSize, bottom + dy));
    }
const ratio = getAspectRatio();

if (ratio) {
  const normalizedRatio = ratio / imageAspect;

  let width = right - left;
  let height = bottom - top;

  if (Math.abs(dx) >= Math.abs(dy)) {
    width = Math.max(minSize, width);
    height = width / normalizedRatio;
  } else {
    height = Math.max(minSize, height);
    width = height * normalizedRatio;
  }

  // Keep the selection inside the image without
  // independently changing its width or height.
  const scale = Math.min(
    1,
    1 / width,
    1 / height
  );

  width *= scale;
  height *= scale;

  // Preserve the opposite edge or center, depending
  // on which handle is being dragged.
  if (drag.handle.includes("w")) {
    left = right - width;
  } else if (drag.handle.includes("e")) {
    right = left + width;
  } else {
    const centerX = (original.x + original.width / 2);
    left = centerX - width / 2;
    right = centerX + width / 2;
  }

  if (drag.handle.includes("n")) {
    top = bottom - height;
  } else if (drag.handle.includes("s")) {
    bottom = top + height;
  } else {
    const centerY = (original.y + original.height / 2);
    top = centerY - height / 2;
    bottom = centerY + height / 2;
  }

  // Shift the complete selection inside the image.
  // This preserves its aspect ratio.
  if (left < 0) {
    right -= left;
    left = 0;
  }

  if (right > 1) {
    left -= right - 1;
    right = 1;
  }

  if (top < 0) {
    bottom -= top;
    top = 0;
  }

  if (bottom > 1) {
    top -= bottom - 1;
    bottom = 1;
  }
}

    setCrop({
      x: left,
      y: top,
      width: right - left,
      height: bottom - top
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const resetCrop = () => {
    setMode("freeform");
    setCrop({
      x: 0.05,
      y: 0.05,
      width: 0.9,
      height: 0.9
    });
  };

 

const applyCrop = async () => {
  if (!layer?.src || processing) return;

  setProcessing(true);

  try {
    const originalImage = new Image();

    await new Promise((resolve, reject) => {
      originalImage.onload = resolve;
      originalImage.onerror = () =>
        reject(new Error("Unable to load image."));

      originalImage.src = layer.src;
    });

    if (
      !originalImage.naturalWidth ||
      !originalImage.naturalHeight
    ) {
      throw new Error("Invalid source image dimensions.");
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

    // Process at full resolution only when Apply is pressed.
    const processedImage = renderLayerWithEffects(
      originalImage,
      effects,
      adjustments,
      {
        preview: false
      }
    );

    if (
      !processedImage ||
      !processedImage.width ||
      !processedImage.height
    ) {
      throw new Error("Unable to process the original image.");
    }

    const sourceImageWidth = processedImage.width;
    const sourceImageHeight = processedImage.height;

    // Keep crop coordinates inside the processed image.
    const cropX = Math.max(0, Math.min(1, crop.x));
    const cropY = Math.max(0, Math.min(1, crop.y));

    const cropRight = Math.max(
      cropX,
      Math.min(1, crop.x + crop.width)
    );

    const cropBottom = Math.max(
      cropY,
      Math.min(1, crop.y + crop.height)
    );

    const sourceX = Math.min(
      sourceImageWidth - 1,
      Math.round(cropX * sourceImageWidth)
    );

    const sourceY = Math.min(
      sourceImageHeight - 1,
      Math.round(cropY * sourceImageHeight)
    );

    const sourceWidth = Math.max(
      1,
      Math.min(
        sourceImageWidth - sourceX,
        Math.round(cropRight * sourceImageWidth) - sourceX
      )
    );

    const sourceHeight = Math.max(
      1,
      Math.min(
        sourceImageHeight - sourceY,
        Math.round(cropBottom * sourceImageHeight) - sourceY
      )
    );

    const outputWidth = mode === "custom"
      ? Math.round(Number(customWidth))
      : sourceWidth;

    const outputHeight = mode === "custom"
      ? Math.round(Number(customHeight))
      : sourceHeight;

    const MAX_DIMENSION = 12000;
    const MAX_PIXELS = 40000000;

    if (
      !Number.isFinite(outputWidth) ||
      !Number.isFinite(outputHeight) ||
      outputWidth < 1 ||
      outputHeight < 1 ||
      outputWidth > MAX_DIMENSION ||
      outputHeight > MAX_DIMENSION ||
      outputWidth * outputHeight > MAX_PIXELS
    ) {
      throw new Error(
        "Invalid dimensions. Maximum size is 12000 pixels per side and 40 megapixels total."
      );
    }

    const canvas = document.createElement("canvas");

    canvas.width = outputWidth;
    canvas.height = outputHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to create crop canvas.");
    }

    context.drawImage(
      processedImage,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      outputWidth,
      outputHeight
    );

    const result = canvas.toDataURL("image/png");

    if (!result || result === "data:,") {
      throw new Error("Failed to generate cropped image.");
    }

    onApply?.({
      src: result,
      naturalWidth: outputWidth,
      naturalHeight: outputHeight,
      cropRect: {
        x: sourceX / sourceImageWidth,
        y: sourceY / sourceImageHeight,
        width: sourceWidth / sourceImageWidth,
        height: sourceHeight / sourceImageHeight
      }
    });

  } catch (error) {
    console.error("Crop failed:", error);

    alert(
      error.message ||
      "Unable to crop this image."
    );
  } finally {
    setProcessing(false);
  }
};



  if (!layer?.src) {
    return null;
  }

  const imageWidth = Math.min(560, 340 * imageAspect);

  return (
    <div className="crop-tool">
      <header className="crop-header">
        <div>
          <Crop size={21} />
          <strong>Crop Image</strong>
        </div>

        <button onClick={onCancel} title="Close Crop">
          <X size={21} />
        </button>
      </header>

      <div className="crop-preview-area">
        <div
          ref={viewportRef}
          className="crop-image-viewport"
          style={{
            width: `min(100%, ${imageWidth}px)`,
            aspectRatio: `${imageAspect}`
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
         <canvas
          ref={previewCanvasRef}
          className="crop-preview-canvas"
          draggable="false"
        />

          <div className="crop-dark-overlay" />

          <div
            className="crop-selection"
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.width * 100}%`,
              height: `${crop.height * 100}%`
            }}
            onPointerDown={handlePointerDown}
          >
            <div className="crop-grid">
              <span />
              <span />
            </div>


            {["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((handle) => (
            <div
                key={handle}
                data-handle={handle}
                className={`crop-handle crop-handle-${handle}`}
            />
            ))}

          </div>
        </div>
      </div>

      <section className="crop-controls">
        <div className="crop-control-heading">
          <strong>Aspect Ratio</strong>

          <button onClick={resetCrop}>
            <RotateCcw size={15} />
            Reset
          </button>
        </div>

        <div className="crop-presets">
          {PRESETS.map((preset) => (
            <button
              key={preset.value}
              className={mode === preset.value ? "active" : ""}
              onClick={() => handleModeChange(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {mode === "custom" && (
          <div className="crop-custom-dimensions">
            <label>
              Width (px)
              <input
                type="number"
                min="1"
                max="12000"
                value={customWidth}
               onChange={(event) => {
                const value = event.target.value;
                setCustomWidth(value);

                if (mode === "custom") {
                  const w = Number(value);
                  const h = Number(customHeight);

                  if (w > 0 && h > 0) {
                    const nextCrop = calculateCrop(w / h);

                    if (nextCrop) {
                      setCrop(nextCrop);
                    }
                  }
                }
              }}
              />
            </label>

            <label>
              Height (px)
              <input
                type="number"
                min="1"
                max="12000"
                value={customHeight}
                onChange={(event) => {
                  const value = event.target.value;
                  setCustomHeight(value);

                  if (mode === "custom") {
                    const w = Number(customWidth);
                    const h = Number(value);

                    if (w > 0 && h > 0) {
                      const nextCrop = calculateCrop(w / h);

                      if (nextCrop) {
                        setCrop(nextCrop);
                      }
                    }
                  }
                }}
              />
            </label>
          </div>
        )}

        <div className="crop-actions">
          <button
            className="crop-cancel-btn"
            onClick={onCancel}
          >
            Cancel
          </button>

          <button
            className="crop-apply-btn"
            onClick={applyCrop}
            disabled={processing}
          >
            <Check size={17} />
            {processing ? "Processing..." : "Apply Crop"}
          </button>
        </div>
      </section>

      <style>{`
        .crop-tool {
          width: 100%;
          height: 100%;
          min-height: 0;
          display: flex;
          flex-direction: column;
          overflow: auto;
          background: #151a15;
          color: white;
          font-family: Arial, sans-serif;
        }

        .crop-header {
          min-height: 54px;
          padding: 0 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #303830;
        }

        .crop-header > div {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .crop-header button,
        .crop-control-heading button {
          background: none;
          border: 0;
          color: #dce5dc;
          cursor: pointer;
        }

        .crop-preview-area {
          flex: 1;
          min-height: 220px;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 18px;
          overflow: auto;
        }

        .crop-image-viewport {
          position: relative;
          max-height: 340px;
          flex-shrink: 0;
          overflow: hidden;
          touch-action: none;
          background: #252b25;
        }

        .crop-image-viewport img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: fill;
          pointer-events: none;
          user-select: none;
        }

        .crop-dark-overlay {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.48);
          pointer-events: none;
        }

        .crop-selection {
          position: absolute;
          border: 2px solid #fff;
          box-sizing: border-box;
          cursor: move;
          touch-action: none;
        }

        .crop-grid {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background:
            linear-gradient(to right,
              transparent 33.1%, #ffffff90 33.3%,
              transparent 33.6%, transparent 66.4%,
              #ffffff90 66.6%, transparent 66.9%),
            linear-gradient(to bottom,
              transparent 33.1%, #ffffff90 33.3%,
              transparent 33.6%, transparent 66.4%,
              #ffffff90 66.6%, transparent 66.9%);
        }

        .crop-handle {
          position: absolute;
          width: 13px;
          height: 13px;
          background: white;
          border: 1px solid #222;
          border-radius: 2px;
          z-index: 2;
          touch-action: none;
        }

        .crop-handle-nw {
          top: -7px;
          left: -7px;
          cursor: nw-resize;
        }

        .crop-handle-ne {
          top: -7px;
          right: -7px;
          cursor: ne-resize;
        }

        .crop-handle-sw {
          bottom: -7px;
          left: -7px;
          cursor: sw-resize;
        }

        .crop-handle-se {
          bottom: -7px;
          right: -7px;
          cursor: se-resize;
        }


        .crop-handle-n {
        top: -6px;
        left: 50%;
        transform: translateX(-50%);
        cursor: n-resize;
        }

        .crop-handle-s {
        bottom: -6px;
        left: 50%;
        transform: translateX(-50%);
        cursor: s-resize;
        }

        .crop-handle-w {
        left: -6px;
        top: 50%;
        transform: translateY(-50%);
        cursor: w-resize;
        }

        .crop-handle-e {
        right: -6px;
        top: 50%;
        transform: translateY(-50%);
        cursor: e-resize;
        }


        .crop-controls {
          padding: 16px;
          border-top: 1px solid #303830;
          background: #191e19;
        }

        .crop-control-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }

        .crop-control-heading button {
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .crop-presets {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .crop-presets button {
          padding: 9px 13px;
          border: 1px solid #394339;
          border-radius: 7px;
          background: #252c25;
          color: #dce5dc;
          cursor: pointer;
        }

        .crop-presets button.active {
          border-color: #79df70;
          background: #263b27;
          color: #9af391;
        }

        .crop-custom-dimensions {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin-top: 16px;
        }

        .crop-custom-dimensions label {
          display: flex;
          flex-direction: column;
          gap: 7px;
          color: #b9c4b9;
          font-size: 12px;
        }

        .crop-custom-dimensions input {
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
          padding: 10px;
          border: 1px solid #394339;
          border-radius: 7px;
          background: #101510;
          color: white;
        }

        .crop-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 18px;
        }

        .crop-actions button {
          min-height: 40px;
          padding: 0 16px;
          border-radius: 7px;
          cursor: pointer;
        }

        .crop-cancel-btn {
          border: 1px solid #465046;
          background: transparent;
          color: white;
        }

        .crop-apply-btn {
          display: flex;
          align-items: center;
          gap: 7px;
          border: 0;
          background: #79df70;
          color: #101510;
          font-weight: 600;
        }

        .crop-apply-btn:disabled {
          opacity: 0.6;
          cursor: wait;
        }

        .crop-preview-canvas {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}
      `}</style>
    </div>
  );
}

export default CropTool;
