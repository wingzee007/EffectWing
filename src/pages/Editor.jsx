import { renderLayerWithEffects } from "../utils/effectsRenderer";
import EffectsPage from "../components/editor/EffectsPage";
import { useEffect, useRef, useState } from "react";
import { saveProject } from "../utils/projectStorage";
import CropTool from "../components/editor/CropTool";
import AdjustmentsPanel from "../components/editor/AdjustmentsPanel";
import TextPanel from "../components/editor/TextPanel";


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
  SlidersHorizontal,
  Sparkles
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


  // Continue with the remaining Editor code below...



const [history, setHistory] = useState({
  past: [],
  future: []
});

// Keep the latest history available synchronously
const historyRef = useRef(history);

const previousLayersRef = useRef(layers);
const pendingHistoryRef = useRef(null);
const historyTimerRef = useRef(null);
const isRestoringHistoryRef = useRef(false);
const [isExporting, setIsExporting] = useState(false);

// Track layer changes for Undo / Redo
useEffect(() => {
  // Ignore changes caused by Undo or Redo
  if (isRestoringHistoryRef.current) {
    previousLayersRef.current = layers;
    isRestoringHistoryRef.current = false;
    return;
  }

  if (layers === previousLayersRef.current) return;

  // Save the state before the first edit in a group
  if (pendingHistoryRef.current === null) {
    pendingHistoryRef.current = JSON.parse(
      JSON.stringify(previousLayersRef.current)
    );

    // A new edit immediately invalidates old Redo history
    if (historyRef.current.future.length > 0) {
      const nextHistory = {
        ...historyRef.current,
        future: []
      };

      historyRef.current = nextHistory;
      setHistory(nextHistory);
    }
  }

  previousLayersRef.current = layers;

  // Group rapid changes into one history entry
  clearTimeout(historyTimerRef.current);

  historyTimerRef.current = setTimeout(() => {
    const snapshot = pendingHistoryRef.current;

    if (snapshot !== null) {
      const nextHistory = {
        past: [
          ...historyRef.current.past,
          snapshot
        ].slice(-50),
        future: []
      };

      historyRef.current = nextHistory;
      setHistory(nextHistory);
    }

    pendingHistoryRef.current = null;
    historyTimerRef.current = null;
  }, 500);

}, [layers]);

// ========================================
// UNDO
// ========================================

const handleUndo = () => {
  clearTimeout(historyTimerRef.current);
  historyTimerRef.current = null;

  const pendingSnapshot = pendingHistoryRef.current;
  pendingHistoryRef.current = null;

  const currentHistory = historyRef.current;

  // Include any edit that hasn't reached its timer yet
  const past = pendingSnapshot !== null
    ? [
        ...currentHistory.past,
        pendingSnapshot
      ].slice(-50)
    : currentHistory.past;

  if (past.length === 0) return;

  const currentLayers = layers;
  const previousLayers = past[past.length - 1];

  const nextHistory = {
    past: past.slice(0, -1),
    future: [
      currentLayers,
      ...currentHistory.future
    ].slice(0, 50)
  };

  historyRef.current = nextHistory;
  setHistory(nextHistory);

  isRestoringHistoryRef.current = true;
  previousLayersRef.current = previousLayers;

  setLayers(previousLayers);
};

// ========================================
// REDO
// ========================================

const handleRedo = () => {
  clearTimeout(historyTimerRef.current);
  historyTimerRef.current = null;

  const pendingSnapshot = pendingHistoryRef.current;

  // An unfinished new edit invalidates Redo
  if (pendingSnapshot !== null) {
    pendingHistoryRef.current = null;

    const currentHistory = historyRef.current;

    const nextHistory = {
      past: [
        ...currentHistory.past,
        pendingSnapshot
      ].slice(-50),
      future: []
    };

    historyRef.current = nextHistory;
    setHistory(nextHistory);

    return;
  }

  const currentHistory = historyRef.current;

  if (currentHistory.future.length === 0) return;

  const currentLayers = layers;
  const nextLayers = currentHistory.future[0];

  const nextHistory = {
    past: [
      ...currentHistory.past,
      currentLayers
    ].slice(-50),
    future: currentHistory.future.slice(1)
  };

  historyRef.current = nextHistory;
  setHistory(nextHistory);

  isRestoringHistoryRef.current = true;
  previousLayersRef.current = nextLayers;

  setLayers(nextLayers);
};

// ========================================
// HISTORY CLEANUP
// ========================================

useEffect(() => {
  return () => {
    clearTimeout(historyTimerRef.current);

    if (transformFrameRef.current !== null) {
      cancelAnimationFrame(transformFrameRef.current);
    }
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
const [isAdjustmentsOpen, setIsAdjustmentsOpen] = useState(false);
const [isExportOpen, setIsExportOpen] = useState(false);


// ========================================
// EXPORT SETTINGS
// ========================================

const [exportFormat, setExportFormat] = useState("png");
const [exportQuality, setExportQuality] = useState(0.92);
const [exportScale, setExportScale] = useState(1);

const [activeAdjustment, setActiveAdjustment] = useState("exposure");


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

useEffect(() => {
  if (!project?.id) return;

  const timeoutId = setTimeout(() => {
    saveProject({
      ...project,
      layers,
      selectedLayer
    }).catch((error) => {
      console.error(
        "Automatic project save failed:",
        error
      );
    });
  }, 700);

  return () => {
    clearTimeout(timeoutId);
  };

}, [project, layers, selectedLayer]);


// ========================================
// MEASURE VISIBLE CANVAS SIZE
// ========================================


useEffect(() => {
  const stage = stageRef.current;

  if (!stage) return;

  let observer;
  let previousWidth = 0;
  let previousHeight = 0;

  const updateSize = () => {
    const width = stage.offsetWidth;
    const height = stage.offsetHeight;

    if (
      width === previousWidth &&
      height === previousHeight
    ) {
      return;
    }

    previousWidth = width;
    previousHeight = height;

    setStageSize({ width, height });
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
}, []);



// ========================================
// IMPORT IMAGES
// ========================================

const handleImportFiles = async (files) => {
  const selectedFiles = Array.from(files || []);

  if (selectedFiles.length === 0) return;

  const imageFiles = selectedFiles.filter(
    (file) =>
      file &&
      file.type?.startsWith("image/") &&
      file.size > 0
  );

  if (imageFiles.length === 0) {
    alert("Please select valid image files.");
    return;
  }

  const newLayers = await Promise.all(
    imageFiles.map((file) => {
      return new Promise((resolve) => {
        const reader = new FileReader();

        reader.onload = () => {
          const src = reader.result;

          if (typeof src !== "string" || !src) {
            resolve(null);
            return;
          }

          try {
            const image = new Image();

            image.onload = () => {
              try {
                if (
                  !image.naturalWidth ||
                  !image.naturalHeight
                ) {
                  resolve(null);
                  return;
                }

                const scale = Math.min(
                  (canvasWidth * 0.8) / image.naturalWidth,
                  (canvasHeight * 0.8) / image.naturalHeight,
                  1
                );

                const width = image.naturalWidth * scale;
                const height = image.naturalHeight * scale;

                const newLayer = {
                  id:
                    globalThis.crypto?.randomUUID?.() ||
                    `layer-${Date.now()}-${Math.random().toString(36).slice(2)}`,

                  type: "image",
                  name: file.name,
                  src,

                  visible: true,

                  x: (canvasWidth - width) / 2,
                  y: (canvasHeight - height) / 2,

                  width,
                  height,

                  naturalWidth: image.naturalWidth,
                  naturalHeight: image.naturalHeight,

                  rotation: 0,
                  opacity: 1,

                  flipX: false,
                  flipY: false,

                  effects: [],
                  adjustments: {}
                };

                resolve(newLayer);

              } catch (error) {
                console.error(
                  "Image layer creation failed:",
                  error
                );

                resolve(null);
              }
            };

            image.onerror = () => resolve(null);

            image.src = src;

          } catch (error) {
            console.error(
              "Image loading failed:",
              error
            );

            resolve(null);
          }
        };

        reader.onerror = () => resolve(null);
        reader.onabort = () => resolve(null);

        try {
          reader.readAsDataURL(file);
        } catch (error) {
          console.error(
            "Image import failed:",
            error
          );

          resolve(null);
        }
      });
    })
  );

  const validLayers = newLayers.filter(Boolean);

  const failedCount = imageFiles.length - validLayers.length;
  const rejectedCount = selectedFiles.length - imageFiles.length;

  if (validLayers.length > 0) {
    setLayers((previous) => [
      ...previous,
      ...validLayers
    ]);

    setSelectedLayer(
      validLayers[validLayers.length - 1].id
    );

    setIsImagePanelOpen(true);
  }

  if (failedCount > 0 || rejectedCount > 0) {
    alert(
      `${validLayers.length} image(s) imported successfully. ` +
      `${failedCount + rejectedCount} file(s) could not be imported.`
    );
  }
};


// ========================================
// OPEN IMAGE PICKER
// ========================================

const handleImportClick = () => {
  fileInputRef.current?.click();
};


// ========================================
// ADD TEXT LAYER
// ========================================

const handleAddText = () => {
  const newLayer = {
    id:
      globalThis.crypto?.randomUUID?.() ||
      `layer-${Date.now()}-${Math.random().toString(36).slice(2)}`,

    type: "text",
    name: "Text Layer",
    text: "Double-click to edit",

    visible: true,

    // Position and dimensions
    x: canvasWidth * 0.2,
    y: canvasHeight * 0.45,
    width: canvasWidth * 0.6,
    height: 140,

    // Transform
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
};


// ========================================
// FILE INPUT CHANGE
// ========================================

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


// ========================================
// SELECT LAYER
// ========================================

const handleSelectLayer = (id) => {
  setSelectedLayer(id);
};


// ========================================
// REORDER LAYERS
// ========================================

const handleReorderLayers = (draggedId, targetId) => {
  if (draggedId === targetId) return;

  setLayers((previous) => {
    const draggedIndex = previous.findIndex(
      (layer) => layer.id === draggedId
    );

    const targetIndex = previous.findIndex(
      (layer) => layer.id === targetId
    );

    if (
      draggedIndex === -1 ||
      targetIndex === -1
    ) {
      return previous;
    }

    const updatedLayers = [...previous];

    const [draggedLayer] = updatedLayers.splice(
      draggedIndex,
      1
    );

    // Adjust target index after removing the dragged layer
    const adjustedTargetIndex =
      draggedIndex < targetIndex
        ? targetIndex - 1
        : targetIndex;

    updatedLayers.splice(
      adjustedTargetIndex,
      0,
      draggedLayer
    );

    return updatedLayers;
  });
};


// ========================================
// TOGGLE LAYER VISIBILITY
// ========================================

const handleToggleVisibility = (id) => {
  setLayers((previous) =>
    previous.map((layer) =>
      layer.id === id
        ? {
            ...layer,
            visible: !layer.visible
          }
        : layer
    )
  );
};




// Delete a layer
const handleDeleteLayer = (id) => {
  if (!id) return;

  const layerIndex = layers.findIndex(
    (layer) => layer.id === id
  );

  if (layerIndex === -1) return;

  const remainingLayers = layers.filter(
    (layer) => layer.id !== id
  );

  setLayers(remainingLayers);

  // Select the nearest remaining layer if the deleted
  // layer was currently selected
  if (selectedLayer === id) {
    const nextIndex = Math.min(
      layerIndex,
      remainingLayers.length - 1
    );

    setSelectedLayer(
      remainingLayers[nextIndex]?.id ?? null
    );
  }
};
// Duplicate a layer
const handleDuplicateLayer = (id) => {
  const sourceLayer = layers.find(
    (layer) => layer.id === id
  );

  if (!sourceLayer) return;

  const newId =
    globalThis.crypto?.randomUUID?.() ??
    `layer-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  const duplicatedLayer = {
    ...sourceLayer,

    id: newId,
    name: `${sourceLayer.name || "Layer"} Copy`,

    x: (Number(sourceLayer.x) || 0) + 30,
    y: (Number(sourceLayer.y) || 0) + 30,

    effects: Array.isArray(sourceLayer.effects)
      ? sourceLayer.effects.map((effect) => ({
          ...effect,
          settings:
            effect.settings &&
            typeof effect.settings === "object" &&
            !Array.isArray(effect.settings)
              ? { ...effect.settings }
              : {}
        }))
      : [],

    adjustments:
      sourceLayer.adjustments &&
      typeof sourceLayer.adjustments === "object"
        ? { ...sourceLayer.adjustments }
        : {}
  };

  setLayers((previous) => {
    const sourceIndex = previous.findIndex(
      (layer) => layer.id === id
    );

    if (sourceIndex === -1) return previous;

    const updated = [...previous];

    updated.splice(
      sourceIndex + 1,
      0,
      duplicatedLayer
    );

    return updated;
  });

  setSelectedLayer(duplicatedLayer.id);
};
// Update selected layer properties
const handleUpdateLayer = (updates) => {
  if (
    !selectedLayer ||
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates)
  ) {
    return;
  }

  setLayers((previous) =>
    previous.map((layer) =>
      layer.id === selectedLayer
        ? { ...layer, ...updates }
        : layer
    )
  );
};
// Update an adjustment on the selected layer

// ========================================
// UPDATE ADJUSTMENT
// ========================================

const handleUpdateAdjustment = (key, value) => {
  if (
    !selectedLayer ||
    typeof key !== "string" ||
    !key.trim()
  ) {
    return;
  }

  setLayers((previous) => {
    let changed = false;

    const updated = previous.map((layer) => {
      if (layer.id !== selectedLayer) return layer;

      const currentAdjustments = layer.adjustments || {};

      // Avoid unnecessary updates when the value hasn't changed
      if (currentAdjustments[key] === value) return layer;

      changed = true;

      return {
        ...layer,
        adjustments: {
          ...currentAdjustments,
          [key]: value
        }
      };
    });

    return changed ? updated : previous;
  });
};


// ========================================
// ADD EFFECT
// ========================================

const handleAddEffect = (effect) => {
  if (!selectedLayer || !effect || !effect.id) return;

  const newEffect = {
    ...effect,
    settings:
      effect.settings &&
      typeof effect.settings === "object" &&
      !Array.isArray(effect.settings)
        ? { ...effect.settings }
        : {}
  };

  setLayers((previous) => {
    let changed = false;

    const updated = previous.map((layer) => {
      if (
        layer.id !== selectedLayer ||
        layer.type === "text" ||
        !layer.src
      ) {
        return layer;
      }

      changed = true;

      return {
        ...layer,
        effects: [
          ...(Array.isArray(layer.effects)
            ? layer.effects
            : []),
          newEffect
        ]
      };
    });

    return changed ? updated : previous;
  });
};


// ========================================
// REMOVE EFFECT
// ========================================

const handleRemoveEffect = (effectId) => {
  if (!selectedLayer || !effectId) return;

  setLayers((previous) => {
    let changed = false;

    const updated = previous.map((layer) => {
      if (
        layer.id !== selectedLayer ||
        layer.type === "text" ||
        !layer.src
      ) {
        return layer;
      }

      const effects = Array.isArray(layer.effects)
        ? layer.effects
        : [];

      const filteredEffects = effects.filter(
        (effect) => effect && effect.id !== effectId
      );

      if (filteredEffects.length === effects.length) {
        return layer;
      }

      changed = true;

      return {
        ...layer,
        effects: filteredEffects
      };
    });

    return changed ? updated : previous;
  });
};


// ========================================
// TOGGLE EFFECT
// ========================================

const handleToggleEffect = (effectId) => {
  if (!selectedLayer || !effectId) return;

  setLayers((previous) => {
    let changed = false;

    const updated = previous.map((layer) => {
      if (
        layer.id !== selectedLayer ||
        layer.type === "text" ||
        !layer.src
      ) {
        return layer;
      }

      const effects = Array.isArray(layer.effects)
        ? layer.effects
        : [];

      const effectExists = effects.some(
        (effect) => effect?.id === effectId
      );

      if (!effectExists) return layer;

      changed = true;

      return {
        ...layer,
        effects: effects.map((effect) =>
          effect?.id === effectId
            ? {
                ...effect,
                enabled: !effect.enabled
              }
            : effect
        )
      };
    });

    return changed ? updated : previous;
  });
};


// ========================================
// UPDATE EFFECT SETTING
// ========================================

const handleUpdateEffect = (
  effectId,
  settingKey,
  value
) => {
  if (
    !selectedLayer ||
    !effectId ||
    typeof settingKey !== "string" ||
    !settingKey.trim()
  ) {
    return;
  }

  setLayers((previous) => {
    let changed = false;

    const updated = previous.map((layer) => {
      if (
        layer.id !== selectedLayer ||
        layer.type === "text" ||
        !layer.src
      ) {
        return layer;
      }

      const effects = Array.isArray(layer.effects)
        ? layer.effects
        : [];

      const targetEffect = effects.find(
        (effect) => effect?.id === effectId
      );

      if (!targetEffect) return layer;

      const currentSettings =
        targetEffect.settings &&
        typeof targetEffect.settings === "object" &&
        !Array.isArray(targetEffect.settings)
          ? targetEffect.settings
          : {};

      if (currentSettings[settingKey] === value) {
        return layer;
      }

      changed = true;

      return {
        ...layer,
        effects: effects.map((effect) =>
          effect?.id === effectId
            ? {
                ...effect,
                settings: {
                  ...currentSettings,
                  [settingKey]: value
                }
              }
            : effect
        )
      };
    });

    return changed ? updated : previous;
  });
};






  // Draw canvas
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

    const projectBackground = project?.background;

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
                // Rounded rectangle fallback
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

              // Draw outline without shadow
              context.shadowColor = "transparent";
              context.shadowBlur = 0;
              context.shadowOffsetX = 0;
              context.shadowOffsetY = 0;

              if (
                layer.outlineEnabled &&
                (Number(layer.outlineWidth ?? 4) > 0)
              ) {
                context.strokeStyle =
                  layer.outlineColor || "#000000";

                context.lineWidth =
                  Number(layer.outlineWidth) || 4;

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

              // Apply shadow to filled text
              if (layer.shadowEnabled) {
                context.shadowColor =
                  layer.shadowColor || "#000000";

                context.shadowBlur =
                  Number(layer.shadowBlur ?? 12);

                context.shadowOffsetX =
                  Number(layer.shadowOffsetX ?? 4);

                context.shadowOffsetY =
                  Number(layer.shadowOffsetY ?? 4);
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

              // Reset shadow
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

        // EXISTING IMAGE LAYER RENDERING
        if (!layer.src) continue;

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
          console.warn(
            "Skipping invalid image layer:",
            layer.name
          );

          continue;
        }

        // Process effects before drawing the layer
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

        const cached = processedImageCacheRef.current.get(
          layer.id
        );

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

          // Horizontal and vertical flipping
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

      // Update the visible canvas only when rendering is complete
      if (
        canvas.width !== canvasWidth ||
        canvas.height !== canvasHeight
      ) {
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
      }

      const visibleContext = canvas.getContext("2d");

      if (!visibleContext) return;

      visibleContext.clearRect(
        0,
        0,
        canvasWidth,
        canvasHeight
      );

      visibleContext.drawImage(
        stagingCanvas,
        0,
        0
      );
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
  layers,
  project?.background,
  canvasWidth,
  canvasHeight,
  isAdjustmentsOpen
]);


  // Get pointer position in original canvas coordinates
  const getCanvasPointer = (event) => {
    const canvas = canvasRef.current;

    if (!canvas || !event) return null;

    const rect = canvas.getBoundingClientRect();

    if (
      !rect.width ||
      !rect.height ||
      !Number.isFinite(event.clientX) ||
      !Number.isFinite(event.clientY)
    ) {
      return null;
    }

    const x =
      (event.clientX - rect.left) *
      (canvasWidth / rect.width);

    const y =
      (event.clientY - rect.top) *
      (canvasHeight / rect.height);

    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return null;
    }

    return { x, y };
  };
  // Begin move, resize or rotation
  const handleTransformStart = (event) => {
    if (!selectedLayer) return;

    event.preventDefault();
    event.stopPropagation();

    const layer = layers.find(
      (item) => item.id === selectedLayer
    );

    if (!layer) return;

    if (
      ![
        layer.x,
        layer.y,
        layer.width,
        layer.height
      ].every(Number.isFinite) ||
      layer.width <= 0 ||
      layer.height <= 0
    ) {
      console.warn("Cannot transform an invalid layer.");
      return;
    }

    const pointer = getCanvasPointer(event);

    if (!pointer) return;

    const handle =
      event.target?.dataset?.handle ||
      event.currentTarget?.dataset?.handle ||
      "move";

    const centerX = layer.x + layer.width / 2;
    const centerY = layer.y + layer.height / 2;

    const radians =
      (layer.rotation || 0) * Math.PI / 180;

    interactionRef.current = {
      pointerId: event.pointerId,
      handle,
      startPointer: pointer,
      startLayer: { ...layer },
      centerX,
      centerY,
      startAngle: Math.atan2(
        pointer.y - centerY,
        pointer.x - centerX
      ),
      startRotation: layer.rotation || 0,
      radians
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn("Could not capture pointer:", error);
    }
  };
  // Update selected layer while dragging
  const handleTransformMove = (event) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    // Keep the latest pointer position
    pendingTransformRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId
    };

    if (transformFrameRef.current !== null) return;

    transformFrameRef.current = requestAnimationFrame(() => {
      transformFrameRef.current = null;

      const pending = pendingTransformRef.current;
      const currentInteraction = interactionRef.current;

      if (
        !pending ||
        !currentInteraction ||
        pending.pointerId !== currentInteraction.pointerId
      ) {
        return;
      }

      const pointer = getCanvasPointer({
        clientX: pending.x,
        clientY: pending.y
      });

      if (!pointer) {
        if (currentInteraction.ending) {
          interactionRef.current = null;
          pendingTransformRef.current = null;
        }

        return;
      }

      const {
        handle,
        startPointer,
        startLayer,
        centerX,
        centerY,
        radians
      } = currentInteraction;

      const dx = pointer.x - startPointer.x;
      const dy = pointer.y - startPointer.y;

      let updates;

      if (handle === "move") {
        updates = {
          x: startLayer.x + dx,
          y: startLayer.y + dy
        };
      } else if (handle === "rotate") {
        const currentAngle = Math.atan2(
          pointer.y - centerY,
          pointer.x - centerX
        );

        const angleDifference =
          (currentAngle - currentInteraction.startAngle) *
          180 / Math.PI;

        updates = {
          rotation:
            currentInteraction.startRotation + angleDifference
        };
      } else {
        const localX =
          dx * Math.cos(radians) +
          dy * Math.sin(radians);

        const localY =
          -dx * Math.sin(radians) +
          dy * Math.cos(radians);

        const directions = {
          nw: [-1, -1],
          n: [0, -1],
          ne: [1, -1],
          e: [1, 0],
          se: [1, 1],
          s: [0, 1],
          sw: [-1, 1],
          w: [-1, 0]
        };

        const [dirX, dirY] = directions[handle] || [0, 0];

        const newWidth = Math.max(
          20,
          startLayer.width + localX * dirX
        );

        const newHeight = Math.max(
          20,
          startLayer.height + localY * dirY
        );

        const shiftX =
          (newWidth - startLayer.width) * dirX / 2;

        const shiftY =
          (newHeight - startLayer.height) * dirY / 2;

        const rotatedShiftX =
          shiftX * Math.cos(radians) -
          shiftY * Math.sin(radians);

        const rotatedShiftY =
          shiftX * Math.sin(radians) +
          shiftY * Math.cos(radians);

        const newCenterX = centerX + rotatedShiftX;
        const newCenterY = centerY + rotatedShiftY;

        updates = {
          width: newWidth,
          height: newHeight,
          x: newCenterX - newWidth / 2,
          y: newCenterY - newHeight / 2
        };
      }

      const targetLayerId = currentInteraction.startLayer.id;

      const validUpdates = Object.values(updates).every(
        Number.isFinite
      );

      if (validUpdates) {
        setLayers((previous) =>
          previous.map((layer) =>
            layer.id === targetLayerId
              ? { ...layer, ...updates }
              : layer
          )
        );
      }

      // Finish only after applying the final position
      if (currentInteraction.ending) {
        interactionRef.current = null;
        pendingTransformRef.current = null;
      }
    });
  };
  // End move, resize or rotation
  const handleTransformEnd = (event) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    // Queue the final pointer position
    handleTransformMove(event);

    // Finish after the pending animation frame applies it
    interaction.ending = true;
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

    // Validate crop coordinates
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      width <= 0 ||
      height <= 0 ||
      x + width > 1.0001 ||
      y + height > 1.0001
    ) {
      console.error("Invalid crop rectangle.");
      return;
    }

    // Validate cropped image dimensions
    if (
      !Number.isFinite(result.naturalWidth) ||
      !Number.isFinite(result.naturalHeight) ||
      result.naturalWidth <= 0 ||
      result.naturalHeight <= 0
    ) {
      console.error("Invalid cropped image dimensions.");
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
          y: newCenterY - newHeight / 2
        };
      })
    );

    setIsCropOpen(false);
  };
  // Cancel crop
  const handleCancelCrop = () => {
    setIsCropOpen(false);
  };




const activeLayer = layers.find(
  (layer) => layer.id === selectedLayer && layer.visible
);

const selectedLayerData =
  layers.find((layer) => layer.id === selectedLayer) ||
  layers.find((layer) => layer.src) ||
  null;


// Selection box dimensions in screen pixels
const scaleX =
  canvasWidth > 0 ? stageSize.width / canvasWidth : 0;

const scaleY =
  canvasHeight > 0 ? stageSize.height / canvasHeight : 0;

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


// Fit selected image inside canvas
const handleFitImage = () => {
  if (
    !activeLayer ||
    activeLayer.type === "text" ||
    !activeLayer.src ||
    !Number.isFinite(activeLayer.naturalWidth) ||
    !Number.isFinite(activeLayer.naturalHeight) ||
    activeLayer.naturalWidth <= 0 ||
    activeLayer.naturalHeight <= 0
  ) {
    return;
  }

  setLayers((previous) =>
    previous.map((layer) => {
      if (layer.id !== selectedLayer) return layer;

      const scale = Math.min(
        canvasWidth / layer.naturalWidth,
        canvasHeight / layer.naturalHeight
      );

      const width = layer.naturalWidth * scale;
      const height = layer.naturalHeight * scale;

      return {
        ...layer,
        width,
        height,
        x: (canvasWidth - width) / 2,
        y: (canvasHeight - height) / 2,
        rotation: 0
      };
    })
  );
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
    // Always render at original image resolution for export.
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
const handleBack = async () => {
  try {
    await saveProject({
      ...project,
      layers,
      selectedLayer
    });

    onBack();
  } catch (error) {
    console.error("Unable to save project:", error);

    alert(
      "Project could not be saved. Please try again."
    );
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

    {isCropOpen ? (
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

    ) : isAdjustmentsOpen ? (
      <div className="adjustments-workspace">

        <div className="adjustments-workspace-header">
          <button
            type="button"
            onClick={() => setIsAdjustmentsOpen(false)}
          >
            Back
          </button>

          <h2>Adjustments</h2>
        </div>

        <div className="adjustments-preview">
          {canvasStage}
        </div>

        <AdjustmentsPanel
          adjustments={selectedLayerData?.adjustments || {}}
          activeAdjustment={activeAdjustment}
          onSelectAdjustment={setActiveAdjustment}
          onChange={handleUpdateAdjustment}
        />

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
              layer={selectedLayerData}
              onUpdateLayer={handleUpdateLayer}
              coordinateScale={
                canvasWidth /
                (stageSize.width || canvasWidth) /
                zoom
              }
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
            onClick={() => setIsCropOpen(true)}
            disabled={!selectedLayerData?.src}
            title="Crop selected image"
          >
            <Crop size={21} />
            <span>Crop</span>
          </button>

          <button
            type="button"
            className={isAdjustmentsOpen ? "active" : ""}
            onClick={() => {
              setIsEffectsOpen(false);
              setIsCropOpen(false);
              setIsAdjustmentsOpen(true);
            }}
            disabled={!selectedLayerData?.src}
            title="Adjust image"
          >
            <SlidersHorizontal size={21} />
            <span>Adjust</span>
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

        </nav>
      </>
    )}

  </div>
);

}

export default Editor;