
import EffectsPage from "../components/editor/EffectsPage";
import { useEffect, useRef, useState } from "react";
import { saveProject } from "../utils/projectStorage";
import CropTool from "../components/editor/CropTool";
import TextPanel from "../components/editor/TextPanel";
import useEditorCanvas from "../hooks/editor/useEditorCanvas";
import useEditorTransform from "../hooks/editor/useEditorTransform";
import useEditorCropActions from "../hooks/editor/useEditorCropActions";
import useEditorImageImport from "../hooks/editor/useEditorImageImport";
import useEditorTextActions from "../hooks/editor/useEditorTextActions";
import useEditorLayers from "../hooks/editor/useEditorLayers";
import useEditorEffects from "../hooks/editor/useEditorEffects";
import useEditorExport from "../hooks/editor/useEditorExport";
import useEditorHistory from "../hooks/editor/useEditorHistory";
import CompressionWorkspace from "../components/editor/CompressionWorkspace";
import BackgroundRemover from "../components/editor/BackgroundRemover";


import {
  ArrowLeft,
  Undo2,
  Redo2,
  ImagePlus,
  Crop,
  Type,  
  Layers,
  Download,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Minimize2,
  Scissors
} from "lucide-react";

import ImageLayerPanel from "../components/editor/ImageLayerPanel";
import TransformPanel from "../components/editor/TransformPanel";

import "../styles/editor.css";
import "../styles/imageLayerPanel.css";
import "../styles/transformPanel.css";
import "../styles/textPanel.css";
import "../styles/export.css";



function measureTextWithSpacing(context, text, spacing) {
  const safeText = String(text ?? "");
  const safeSpacing = Number.isFinite(Number(spacing))
    ? Number(spacing)
    : 0;

  if (safeText.length === 0) return 0;

  if ("letterSpacing" in context) {
    context.save();

    try {
      context.letterSpacing = `${safeSpacing}px`;

      return context.measureText(safeText).width;
    } finally {
      context.restore();
    }
  }

  const characters = Array.from(safeText);

  const characterWidth = characters.reduce(
    (total, character) =>
      total + context.measureText(character).width,
    0
  );

  return (
    characterWidth +
    Math.max(0, characters.length - 1) * safeSpacing
  );
}


function drawTextWithSpacing(
  context,
  method,
  text,
  x,
  y,
  maxWidth,
  spacing,
  alignment
) {
  const safeText = String(text ?? "");

  if (!safeText) return;

  if (method !== "fillText" && method !== "strokeText") {
    throw new Error(`Unsupported canvas text method: ${method}`);
  }

  const safeSpacing = Number.isFinite(Number(spacing))
    ? Number(spacing)
    : 0;

  const safeMaxWidth = Number(maxWidth);

  const hasMaxWidth =
    Number.isFinite(safeMaxWidth) && safeMaxWidth > 0;

  // Native letter spacing support
  if ("letterSpacing" in context) {
    context.save();

    try {
      context.letterSpacing = `${safeSpacing}px`;

      if (hasMaxWidth) {
        context[method](
          safeText,
          x,
          y,
          safeMaxWidth
        );
      } else {
        context[method](safeText, x, y);
      }
    } finally {
      context.restore();
    }

    return;
  }

  // Fallback for browsers without native letter spacing
  const characters = Array.from(safeText);

  const totalWidth = measureTextWithSpacing(
    context,
    safeText,
    safeSpacing
  );

  const scaleX =
    hasMaxWidth && totalWidth > safeMaxWidth && totalWidth > 0
      ? safeMaxWidth / totalWidth
      : 1;

  const scaledWidth = totalWidth * scaleX;

  let startX = x;

  if (alignment === "center") {
    startX -= scaledWidth / 2;
  } else if (alignment === "right") {
    startX -= scaledWidth;
  }

  context.save();

  try {
    context.textAlign = "left";

    context.translate(startX, y);
    context.scale(scaleX, 1);

    let cursor = 0;

    characters.forEach((character, index) => {
      context[method](character, cursor, 0);

      cursor += context.measureText(character).width;

      if (index < characters.length - 1) {
        cursor += safeSpacing;
      }
    });
  } finally {
    context.restore();
  }
}



function Editor({ project, onBack }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const interactionRef = useRef(null);
  const transformFrameRef = useRef(null);
  const pendingTransformRef = useRef(null);
  const fileInputRef = useRef(null);

  const imageCacheRef = useRef(new Map());
  const processedImageCacheRef = useRef(new Map());

  const [layers, setLayers] = useState(() =>
    Array.isArray(project?.layers) ? project.layers : []
  );



  // Clean up cached images that are no longer used
 
useEffect(() => {
  const activeImageLayers = layers.filter(
    (layer) =>
      layer &&
      typeof layer === "object" &&
      layer.type !== "text" &&
      typeof layer.src === "string" &&
      layer.src.length > 0
  );

  const activeLayersById = new Map(
    activeImageLayers.map((layer) => [
      layer.id,
      layer
    ])
  );

  const activeImageSources = new Set(
    activeImageLayers.map((layer) => layer.src)
  );

  // Remove processed images belonging to deleted layers
  // or layers whose image source has changed.
  for (const [layerId, cached] of processedImageCacheRef.current) {
    const currentLayer = activeLayersById.get(layerId);

    if (
      !currentLayer ||
      !cached ||
      cached.src !== currentLayer.src
    ) {
      processedImageCacheRef.current.delete(layerId);
    }
  }

  // Remove original images that are no longer used.
  for (const [src] of imageCacheRef.current) {
    if (!activeImageSources.has(src)) {
      imageCacheRef.current.delete(src);
    }
  }
}, [layers]);


// ========================================
// EDITOR CLEANUP
// ========================================

useEffect(() => {
  return () => {
    const frameId = transformFrameRef.current;

    if (frameId !== null) {
      cancelAnimationFrame(frameId);
    }

    transformFrameRef.current = null;
    pendingTransformRef.current = null;
    interactionRef.current = null;
  };
}, []);


// ========================================
// SELECTED LAYER
// ========================================

const [selectedLayer, setSelectedLayer] = useState(() => {
  const existingLayers = Array.isArray(project?.layers)
    ? project.layers
    : [];

  const savedLayer = existingLayers.find(
    (layer) => layer.id === project?.selectedLayer
  );

  return (
    savedLayer?.id ??
    existingLayers.find((layer) => layer.src)?.id ??
    null
  );
});

  
// ========================================
// CANVAS SIZE
// ========================================

const [stageSize, setStageSize] = useState({
  width: 0,
  height: 0
});

const canvasWidth =
  Number.isFinite(Number(project?.width)) &&
  Number(project?.width) > 0
    ? Number(project.width)
    : 1080;

const canvasHeight =
  Number.isFinite(Number(project?.height)) &&
  Number(project?.height) > 0
    ? Number(project.height)
    : 1920;


// ========================================
// PANEL STATES
// ========================================

const [isImagePanelOpen, setIsImagePanelOpen] = useState(true);
const [isEffectsOpen, setIsEffectsOpen] = useState(false);
const [isCropOpen, setIsCropOpen] = useState(false);
const [isExportOpen, setIsExportOpen] = useState(false);
const [isCompressionOpen, setIsCompressionOpen] = useState(false);
const [isBackgroundRemoverOpen, setIsBackgroundRemoverOpen] = useState(false);


// ========================================
// EXPORT SETTINGS
// ========================================

const [exportFormat, setExportFormat] = useState("png");
const [exportQuality, setExportQuality] = useState(0.92);
const [exportScale, setExportScale] = useState(1);

const {
  prepareLayerForCrop,
  handleApplyCrop,
  handleCancelCrop
} = useEditorCropActions({
  layers,
  selectedLayer,
  setLayers,
  setIsCropOpen,
  processedImageCacheRef
});

 const {
  handleTransformStart,
  handleTransformMove,
  handleTransformEnd
} = useEditorTransform({
  canvasRef,
  canvasWidth,
  canvasHeight,
  selectedLayer,
  layers,
  setLayers,
  interactionRef,
  transformFrameRef,
  pendingTransformRef
});

const {
  handleImportFiles
} = useEditorImageImport({
  canvasWidth,
  canvasHeight,
  setLayers,
  setSelectedLayer,
  setIsImagePanelOpen
});

const {
  handleAddText
} = useEditorTextActions({
  canvasWidth,
  canvasHeight,
  setLayers,
  setSelectedLayer,
  setIsImagePanelOpen
});

const {
  handleSelectLayer,
  handleReorderLayers,
  handleToggleVisibility,
  handleDeleteLayer,
  handleDuplicateLayer,
  handleUpdateLayer
} = useEditorLayers({
  layers,
  selectedLayer,
  setLayers,
  setSelectedLayer
});

const {
  handleAddEffect,
  handleRemoveEffect,
  handleToggleEffect,
  handleUpdateEffect
} = useEditorEffects({
  setLayers,
  selectedLayer
});

const {
  handleUndo,
  handleRedo
} = useEditorHistory({
  layers,
  setLayers
});

const {
  isExporting,
  handleExport
} = useEditorExport({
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
});

// ========================================
// ZOOM
// ========================================

const [zoom, setZoom] = useState(1);

const changeZoom = (amount) => {
  const safeAmount = Number(amount);

  if (!Number.isFinite(safeAmount)) return;

  setZoom((previous) =>
    Math.min(3, Math.max(0.25, previous + safeAmount))
  );
};

const resetZoom = () => {
  setZoom(1);
};


// ========================================
// AUTOMATIC PROJECT SAVE
// ========================================

const autosaveTimerRef = useRef(null);

useEffect(() => {
  if (!project?.id) return;

  if (autosaveTimerRef.current !== null) {
    clearTimeout(autosaveTimerRef.current);
  }

  autosaveTimerRef.current = setTimeout(() => {
    autosaveTimerRef.current = null;

    saveProject({
      ...project,
      layers,
      selectedLayer
    }).catch((error) => {
      console.error("Automatic project save failed:", error);
    });
  }, 1500);

  return () => {
    if (autosaveTimerRef.current !== null) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
  };
}, [project, layers, selectedLayer]);


// ========================================
// MEASURE VISIBLE CANVAS SIZE
// ========================================


useEffect(() => {
  const stage = stageRef.current;

  if (!stage) {
    setStageSize({ width: 0, height: 0 });
    return;
  }

  let observer;

  const updateSize = () => {
    const width = stage.offsetWidth;
    const height = stage.offsetHeight;

    setStageSize((previous) => {
      if (
        previous.width === width &&
        previous.height === height
      ) {
        return previous;
      }

      return { width, height };
    });
  };

  updateSize();

  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(updateSize);
    observer.observe(stage);
  } else {
    window.addEventListener("resize", updateSize);
  }

  return () => {
    if (observer) {
      observer.disconnect();
    } else {
      window.removeEventListener("resize", updateSize);
    }
  };
}, [
  isCropOpen,
  isEffectsOpen,
  isExportOpen
]);


// ========================================
// IMPORT IMAGES
// ========================================

const handleImportClick = () => {
  fileInputRef.current?.click();
};
const handleFileInputChange = (event) => {
  const files = Array.from(
    event.target.files || []
  );

  // Reset immediately so the same file can be selected again
  event.target.value = "";

  if (files.length > 0) {
    // Pass ALL files so rejected-file counts remain accurate
    handleImportFiles(files);
  }
};


useEditorCanvas({
  canvasRef,
  layers,
  projectBackground: project?.background,
  canvasWidth,
  canvasHeight,
  isEffectsOpen,
  isExportOpen,
  imageCacheRef,
  processedImageCacheRef,
  measureTextWithSpacing,
  drawTextWithSpacing
});


const activeLayer = layers.find(
  (layer) => layer.id === selectedLayer && layer.visible
);

const selectedLayerData =
  layers.find((layer) => layer.id === selectedLayer) ||
  layers.find((layer) => layer.src) ||
  null;

  const selectedImageLayer =
  layers.find(
    (layer) =>
      layer.id === selectedLayer &&
      layer.type !== "text" &&
      typeof layer.src === "string" &&
      layer.src.length > 0
  ) ||
  layers.find(
    (layer) =>
      layer.type !== "text" &&
      typeof layer.src === "string" &&
      layer.src.length > 0
  ) ||
  null;


// Selection box dimensions in screen pixels
const scaleX =
  canvasWidth > 0 ? stageSize.width / canvasWidth : 0;

const scaleY =
  canvasHeight > 0 ? stageSize.height / canvasHeight : 0;

const coordinateScale = (scaleX + scaleY) / 2;

const selectionStyle = activeLayer
  ? {
      left: activeLayer.x * scaleX,
      top: activeLayer.y * scaleY,
      width: activeLayer.width * scaleX,
      height: activeLayer.height * scaleY,
      transform: `rotate(${activeLayer.rotation || 0}deg)`
    }
  : {};

const handles = [
  ["nw", "0%", "0%"],
  ["n", "50%", "0%"],
  ["ne", "100%", "0%"],
  ["e", "100%", "50%"],
  ["se", "100%", "100%"],
  ["s", "50%", "100%"],
  ["sw", "0%", "100%"],
  ["w", "0%", "50%"]
];

const handleFitImage = () => {
  if (!selectedLayer) return;

  setLayers((previous) => {
    const index = previous.findIndex(
      (layer) => layer.id === selectedLayer
    );

    if (index === -1) return previous;

    const layer = previous[index];

    if (
      !layer ||
      layer.type === "text" ||
      !layer.src ||
      !Number.isFinite(layer.naturalWidth) ||
      !Number.isFinite(layer.naturalHeight) ||
      layer.naturalWidth <= 0 ||
      layer.naturalHeight <= 0
    ) {
      return previous;
    }

    const scale = Math.min(
      canvasWidth / layer.naturalWidth,
      canvasHeight / layer.naturalHeight
    );

    const width = layer.naturalWidth * scale;
    const height = layer.naturalHeight * scale;

    const updatedLayer = {
      ...layer,
      width,
      height,
      x: (canvasWidth - width) / 2,
      y: (canvasHeight - height) / 2,
      rotation: 0
    };

    const next = [...previous];
    next[index] = updatedLayer;

    return next;
  });
};

const handleApplyBackgroundRemoval = ({ src, width, height }) => {
  if (
    !src ||
    !selectedLayer ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return;
  }

  setLayers((previous) => {
    const index = previous.findIndex(
      (layer) => layer.id === selectedLayer
    );

    if (index === -1) return previous;

    const layer = previous[index];

    if (!layer || layer.type === "text") {
      return previous;
    }

    const next = [...previous];

    next[index] = {
      ...layer,
      src,
      naturalWidth: width,
      naturalHeight: height
    };

    return next;
  });

  processedImageCacheRef.current.delete(selectedLayer);
  setIsBackgroundRemoverOpen(false);
};


// Allow images to be dragged over the canvas
const handleCanvasDragOver = (event) => {
  event.preventDefault();

  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = "copy";
  }
};
// Import images dropped onto the canvas
const handleCanvasDrop = (event) => {
  event.preventDefault();
  event.stopPropagation();

  const files = Array.from(
    event.dataTransfer?.files || []
  );

  if (files.length > 0) {
    handleImportFiles(files);
  }
};
// Canvas stage
const canvasStage = (
  <div
    className="canvas-stage"
    ref={stageRef}
    // Enable these two handlers if you want drag-and-drop import:
    // onDragOver={handleCanvasDragOver}
    // onDrop={handleCanvasDrop}
    style={{
      "--canvas-ratio": `${canvasWidth} / ${canvasHeight}`,
      transform: `scale(${zoom})`,
      transformOrigin: "center center"
    }}
  >
    <canvas
      ref={canvasRef}
      className="editor-canvas"
    />

    {activeLayer && stageSize.width > 0 && (
      <div
        className="selection-overlay"
        style={selectionStyle}
        onPointerDown={handleTransformStart}
        onPointerMove={handleTransformMove}
        onPointerUp={handleTransformEnd}
        onPointerCancel={handleTransformEnd}
      >
        <div
          className="transform-rotate-handle"
          data-handle="rotate"
          title="Rotate"
        />

        {handles.map(([name, left, top]) => (
          <div
            key={name}
            className="transform-handle"
            data-handle={name}
            style={{ left, top }}
          />
        ))}
      </div>
    )}
  </div>
);

const handleBack = async () => {
  if (autosaveTimerRef.current !== null) {
    clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = null;
  }

  try {
    await saveProject({
      ...project,
      layers,
      selectedLayer
    });

    onBack();
  } catch (error) {
    console.error("Unable to save project:", error);

    alert("Project could not be saved. Please try again.");
  }
};

return (
  <div className="editor-page">

    {/* TOP BAR */}
    <header className="editor-header">
      <button
        type="button"
        onClick={handleBack}
        aria-label="Go back"
      >
        <ArrowLeft size={21} />
      </button>

      <div className="editor-project-info">
        <h2>{project?.name || "Untitled Project"}</h2>
        <span>{canvasWidth} × {canvasHeight}</span>
      </div>

      <div className="editor-header-actions">
        <button
          type="button"
          onClick={handleUndo}
          aria-label="Undo"
          title="Undo"
        >
          <Undo2 size={20} />
        </button>

        <button
          type="button"
          onClick={handleRedo}
          aria-label="Redo"
          title="Redo"
        >
          <Redo2 size={20} />
        </button>
      </div>
    </header>

    {/* WORKSPACES */}

{isBackgroundRemoverOpen ? (
  <BackgroundRemover
    imageSrc={selectedImageLayer?.src}
    imageName={selectedImageLayer?.name || "Image"}
    imageWidth={selectedImageLayer?.naturalWidth}
    imageHeight={selectedImageLayer?.naturalHeight}
    onClose={() => setIsBackgroundRemoverOpen(false)}
    onApply={
      selectedImageLayer
        ? handleApplyBackgroundRemoval
        : undefined
    }
  />
) : isCompressionOpen ? (
  <CompressionWorkspace
    onClose={() => setIsCompressionOpen(false)}
  />
) : isCropOpen ? (

    
      <CropTool
        layer={selectedLayerData}
        onApply={handleApplyCrop}
        onCancel={handleCancelCrop}
      />
    ) : isEffectsOpen ? (
      <EffectsPage
        layers={layers}
        selectedLayer={selectedLayer}
        onSelectLayer={handleSelectLayer}
        onClose={() => setIsEffectsOpen(false)}
        canvasContent={canvasStage}
        appliedEffects={selectedLayerData?.effects || []}
        onAddEffect={handleAddEffect}
        onRemoveEffect={handleRemoveEffect}
        onToggleEffect={handleToggleEffect}
        onUpdateEffect={handleUpdateEffect}
      />
    ) : isExportOpen ? (
      <div className="export-workspace">

        <div className="export-workspace-header">
          <button
            type="button"
            onClick={() => setIsExportOpen(false)}
          >
            <ArrowLeft size={20} />
            Back
          </button>

          <h2>Export Image</h2>
        </div>

        <div className="export-preview">
          {canvasStage}
        </div>

        <div className="export-settings">

          {/* FILE FORMAT */}
          <div className="export-setting-group">
            <h3>File Format</h3>

            <div className="export-format-options">
              <button
                type="button"
                className={exportFormat === "png" ? "active" : ""}
                onClick={() => setExportFormat("png")}
              >
                PNG
              </button>

              <button
                type="button"
                className={exportFormat === "jpeg" ? "active" : ""}
                onClick={() => setExportFormat("jpeg")}
              >
                JPEG
              </button>
            </div>
          </div>

          {/* JPEG QUALITY */}
          {exportFormat === "jpeg" && (
            <div className="export-setting-group">
              <h3>JPEG Quality</h3>

              <div className="export-quality-control">
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={exportQuality}
                  onChange={(event) =>
                    setExportQuality(Number(event.target.value))
                  }
                />

                <span>
                  {Math.round(exportQuality * 100)}%
                </span>
              </div>
            </div>
          )}

          {/* RESOLUTION */}
          <div className="export-setting-group">
            <h3>Resolution</h3>

            <div className="export-format-options">
              <button
                type="button"
                className={exportScale === 0.5 ? "active" : ""}
                onClick={() => setExportScale(0.5)}
              >
                50%
              </button>

              <button
                type="button"
                className={exportScale === 1 ? "active" : ""}
                onClick={() => setExportScale(1)}
              >
                Original
              </button>

              <button
                type="button"
                className={exportScale === 2 ? "active" : ""}
                onClick={() => setExportScale(2)}
              >
                200%
              </button>
            </div>

            <p>
              Output size:{" "}
              {Math.round(canvasWidth * exportScale)} ×{" "}
              {Math.round(canvasHeight * exportScale)} px
            </p>
          </div>

         
{/* DOWNLOAD */}
<div className="export-action">
  <button
    type="button"
    className="export-download-button"
    onClick={handleExport}
    disabled={isExporting}
    aria-busy={isExporting}
  >
    {isExporting ? (
      <>
        <span className="export-loading-spinner" />
        Exporting...
      </>
    ) : (
      <>
        <Download size={20} />
        Download Image
      </>
    )}
  </button>
</div>


        </div>
      </div>

    ) : (

      <>
        {/* MAIN EDITOR WORKSPACE */}
        <main
          className={`editor-workspace ${
            isImagePanelOpen ? "" : "panel-closed"
          }`}
        >

          {/* CANVAS CONTAINER */}
          <div
            className="canvas-container"
            onDragOver={handleCanvasDragOver}
            onDrop={handleCanvasDrop}
          >

            {/* ZOOM CONTROLS */}
            <div className="canvas-zoom-controls">

              <button
                type="button"
                onClick={() => changeZoom(-0.1)}
                title="Zoom out"
              >
                <ZoomOut size={18} />
              </button>

              <span>{Math.round(zoom * 100)}%</span>

              <button
                type="button"
                onClick={() => changeZoom(0.1)}
                title="Zoom in"
              >
                <ZoomIn size={18} />
              </button>

              <button
                type="button"
                onClick={resetZoom}
                title="Fit canvas"
              >
                <Maximize2 size={18} />
                <span>Fit</span>
              </button>

              <button
                type="button"
                onClick={handleFitImage}
                disabled={!activeLayer?.src}
                title="Fit selected image"
              >
                <Maximize2 size={21} />
                <span>Fit Image</span>
              </button>

            </div>

            {canvasStage}

          </div>

          {/* IMAGE LAYERS PANEL */}
          {isImagePanelOpen && (
            <ImageLayerPanel
              layers={layers}
              selectedLayer={selectedLayer}
              onSelectLayer={handleSelectLayer}
              onImportFiles={handleImportFiles}
              onToggleVisibility={handleToggleVisibility}
              onDeleteLayer={handleDeleteLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onClose={() => setIsImagePanelOpen(false)}
              onReorderLayers={handleReorderLayers}
            />
          )}

          {/* SELECTED LAYER PANEL */}
          {selectedLayerData?.type === "text" ? (
            <TextPanel
              layer={selectedLayerData}
              onUpdateLayer={handleUpdateLayer}
            />
          ) : (
          <TransformPanel
          key={selectedLayerData?.id}
          layer={selectedLayerData}
          onUpdateLayer={handleUpdateLayer}
          coordinateScale={coordinateScale}
          />
        )}

        </main>

        {/* IMAGE FILE INPUT */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handleFileInputChange}
        />

        {/* BOTTOM TOOLBAR */}
        <nav className="editor-toolbar">

          <button
            type="button"
            onClick={() => {
              setIsImagePanelOpen(true);
              handleImportClick();
            }}
          >
            <ImagePlus size={23} />
            <span>Import</span>
          </button>

          <button
            type="button"
            className={isEffectsOpen ? "active" : ""}
            onClick={() => setIsEffectsOpen(true)}
            title="Open Effects"
          >
            <Sparkles size={21} />
            <span>Effects</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const ready = await prepareLayerForCrop();

              if (ready) {
                setIsCropOpen(true);
              }
            }}
            disabled={!selectedLayerData?.src}
            title="Crop selected image"
          >
            <Crop size={21} />
            <span>Crop</span>
          </button>

          <button
            type="button"
            onClick={handleAddText}
            title="Add a text layer"
          >
            <Type size={21} />
            <span>Text</span>
          </button>

          <button
            type="button"
            className={isImagePanelOpen ? "active" : ""}
            onClick={() =>
              setIsImagePanelOpen((previous) => !previous)
            }
          >
            <Layers size={21} />
            <span>Layers</span>
          </button>

          <button
            type="button"
            className={isExportOpen ? "active" : ""}
            onClick={() => setIsExportOpen(true)}
          >
            <Download size={21} />
            <span>Export</span>
          </button>

          <button
            type="button"
            className={isCompressionOpen ? "active" : ""}
            onClick={() => {
              setIsCropOpen(false);
              setIsEffectsOpen(false);
              setIsExportOpen(false);
              setIsCompressionOpen(true);
            }}
            title="Compress image"
          >
            <Minimize2 size={21} />
            <span>Compress</span>
          </button>

          <button
            type="button"
            className={isBackgroundRemoverOpen ? "active" : ""}
            onClick={() => {
              setIsCropOpen(false);
              setIsEffectsOpen(false);
              setIsExportOpen(false);
              setIsCompressionOpen(false);
              setIsBackgroundRemoverOpen(true);
            }}
            title="Remove image background"
          >
            <Scissors size={21} />
            <span>Remove BG</span>
          </button>

        </nav>
      </>
    )}

  </div>
);

}

export default Editor;