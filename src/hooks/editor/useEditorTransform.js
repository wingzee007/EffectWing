
const HANDLE_DIRECTIONS = {
  nw: [-1, -1],
  n: [0, -1],
  ne: [1, -1],
  e: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  w: [-1, 0]
};

const MIN_LAYER_SIZE = 20;

export default function useEditorTransform({
  canvasRef,
  canvasWidth,
  canvasHeight,
  selectedLayer,
  layers,
  setLayers,
  interactionRef,
  transformFrameRef,
  pendingTransformRef
}) {
  // ========================================
  // POINTER CONVERSION
  // ========================================

  const getCanvasPointer = (event, cachedRect = null) => {
    const canvas = canvasRef?.current;

    if (!canvas || !event) return null;

    const rect = cachedRect || canvas.getBoundingClientRect();

    if (
      !rect ||
      !rect.width ||
      !rect.height ||
      !Number.isFinite(event.clientX) ||
      !Number.isFinite(event.clientY) ||
      !Number.isFinite(canvasWidth) ||
      !Number.isFinite(canvasHeight) ||
      canvasWidth <= 0 ||
      canvasHeight <= 0
    ) {
      return null;
    }

    return {
      x:
        (event.clientX - rect.left) *
        (canvasWidth / rect.width),

      y:
        (event.clientY - rect.top) *
        (canvasHeight / rect.height)
    };
  };

  // ========================================
  // APPLY LAYER TRANSFORM
  // ========================================

  const applyLayerTransform = (targetId, updates) => {
    if (typeof setLayers !== "function") return;

    setLayers((previous) => {
      if (!Array.isArray(previous)) return previous;

      const index = previous.findIndex(
        (layer) => layer?.id === targetId
      );

      if (index === -1) return previous;

      const currentLayer = previous[index];

      const hasChanges =
        (updates.x !== undefined &&
          !Object.is(currentLayer.x, updates.x)) ||
        (updates.y !== undefined &&
          !Object.is(currentLayer.y, updates.y)) ||
        (updates.width !== undefined &&
          !Object.is(currentLayer.width, updates.width)) ||
        (updates.height !== undefined &&
          !Object.is(currentLayer.height, updates.height)) ||
        (updates.rotation !== undefined &&
          !Object.is(currentLayer.rotation, updates.rotation));

      if (!hasChanges) return previous;

      const nextLayers = [...previous];

      nextLayers[index] = {
        ...currentLayer,
        ...updates
      };

      return nextLayers;
    });
  };

  // ========================================
  // TRANSFORM START
  // ========================================

  const handleTransformStart = (event) => {
    if (!selectedLayer || !event) return;

    event.preventDefault();
    event.stopPropagation();

    const layer = Array.isArray(layers)
      ? layers.find((item) => item?.id === selectedLayer)
      : null;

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
      return;
    }

    const canvas = canvasRef?.current;

    if (!canvas) return;

    const canvasRect = canvas.getBoundingClientRect();

    const pointer = getCanvasPointer(event, canvasRect);

    if (!pointer) return;

    // Clear any unfinished previous interaction.
    if (transformFrameRef.current !== null) {
      cancelAnimationFrame(transformFrameRef.current);
      transformFrameRef.current = null;
    }

    pendingTransformRef.current = null;

    const handle =
      event.target?.dataset?.handle ||
      event.currentTarget?.dataset?.handle ||
      "move";

    const centerX = layer.x + layer.width / 2;
    const centerY = layer.y + layer.height / 2;

    const startRotation = Number(layer.rotation) || 0;

    const radians =
      (startRotation * Math.PI) / 180;

    interactionRef.current = {
      pointerId: event.pointerId,
      handle,
      canvasRect,

      startPointer: pointer,
      startLayer: { ...layer },

      centerX,
      centerY,

      startAngle: Math.atan2(
        pointer.y - centerY,
        pointer.x - centerX
      ),

      startRotation,
      radians,
      ending: false
    };

    try {
      event.currentTarget?.setPointerCapture?.(
        event.pointerId
      );
    } catch {
      // Pointer capture may not be supported.
    }
  };

  // ========================================
  // TRANSFORM MOVE
  // ========================================

  const handleTransformMove = (event) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      !event ||
      interaction.pointerId !== event.pointerId ||
      !Number.isFinite(event.clientX) ||
      !Number.isFinite(event.clientY)
    ) {
      return;
    }

    pendingTransformRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId
    };

    // Only one animation frame can be pending.
    if (transformFrameRef.current !== null) return;

    transformFrameRef.current = requestAnimationFrame(() => {
      transformFrameRef.current = null;

      const pending = pendingTransformRef.current;
      const current = interactionRef.current;

      if (
        !pending ||
        !current ||
        pending.pointerId !== current.pointerId
      ) {
        return;
      }

      const pointer = getCanvasPointer(
        {
          clientX: pending.x,
          clientY: pending.y
        },
        current.canvasRect
      );

      if (!pointer) {
        if (current.ending) {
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
      } = current;

      const dx = pointer.x - startPointer.x;
      const dy = pointer.y - startPointer.y;

      let updates = null;

      // ------------------------------------
      // MOVE
      // ------------------------------------

      if (handle === "move") {
        updates = {
          x: startLayer.x + dx,
          y: startLayer.y + dy
        };
      }

      // ------------------------------------
      // ROTATE
      // ------------------------------------

      else if (handle === "rotate") {
        const currentAngle = Math.atan2(
          pointer.y - centerY,
          pointer.x - centerX
        );

        const angleDifference =
          ((currentAngle - current.startAngle) * 180) /
          Math.PI;

        updates = {
          rotation:
            current.startRotation + angleDifference
        };
      }

      // ------------------------------------
      // RESIZE
      // ------------------------------------

      else {
        const [dirX, dirY] =
          HANDLE_DIRECTIONS[handle] || [1, 1];

        const localX =
          dx * Math.cos(radians) +
          dy * Math.sin(radians);

        const localY =
          -dx * Math.sin(radians) +
          dy * Math.cos(radians);

        const movementX = localX * dirX;
        const movementY = localY * dirY;

        const activeAxes =
          (dirX !== 0 ? 1 : 0) +
          (dirY !== 0 ? 1 : 0);

        const zoomDelta =
          (movementX + movementY) / activeAxes;

        const scaleFactor = Math.max(
          0.05,
          1 +
            (zoomDelta /
              Math.max(startLayer.width, startLayer.height)) *
              2
        );

        // Preserve aspect ratio while respecting minimum size.
        const minimumScale = Math.max(
          MIN_LAYER_SIZE / startLayer.width,
          MIN_LAYER_SIZE / startLayer.height
        );

        const finalScale = Math.max(
          scaleFactor,
          minimumScale
        );

        const newWidth =
          startLayer.width * finalScale;

        const newHeight =
          startLayer.height * finalScale;

        updates = {
          width: newWidth,
          height: newHeight,
          x: centerX - newWidth / 2,
          y: centerY - newHeight / 2
        };
      }

      // ------------------------------------
      // APPLY VALID TRANSFORM
      // ------------------------------------

      if (
        updates &&
        Object.values(updates).every(Number.isFinite)
      ) {
        applyLayerTransform(startLayer.id, updates);
      }

      // ------------------------------------
      // FINISH INTERACTION
      // ------------------------------------

      if (current.ending) {
        interactionRef.current = null;
        pendingTransformRef.current = null;
      }
    });
  };

  // ========================================
  // TRANSFORM END
  // ========================================

  const handleTransformEnd = (event) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      !event ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    // Process the final pointer position.
    handleTransformMove(event);

    interaction.ending = true;

    // If the final event was invalid and no frame
    // is scheduled, safely finish the interaction.
    if (transformFrameRef.current === null) {
      interactionRef.current = null;
      pendingTransformRef.current = null;
    }
  };

  return {
    handleTransformStart,
    handleTransformMove,
    handleTransformEnd
  };
}