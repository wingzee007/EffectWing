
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

    return {
      x: (event.clientX - rect.left) * (canvasWidth / rect.width),
      y: (event.clientY - rect.top) * (canvasHeight / rect.height)
    };
  };

  const handleTransformStart = (event) => {
    if (!selectedLayer) return;

    event.preventDefault();
    event.stopPropagation();

    const layer = layers.find((item) => item.id === selectedLayer);
    if (!layer) return;

    if (
      ![layer.x, layer.y, layer.width, layer.height].every(Number.isFinite) ||
      layer.width <= 0 ||
      layer.height <= 0
    ) {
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

    const radians = (Number(layer.rotation) || 0) * Math.PI / 180;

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
      startRotation: Number(layer.rotation) || 0,
      radians
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture may be unavailable on some devices.
    }
  };

  const handleTransformMove = (event) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    pendingTransformRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId
    };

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

      const pointer = getCanvasPointer({
        clientX: pending.x,
        clientY: pending.y
      });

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
          (currentAngle - current.startAngle) * 180 / Math.PI;

        updates = {
          rotation: current.startRotation + angleDifference
        };
      } 
     else {
        const localX =
            dx * Math.cos(radians) + dy * Math.sin(radians);

        const localY =
            -dx * Math.sin(radians) + dy * Math.cos(radians);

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

        const [dirX, dirY] = directions[handle] || [1, 1];

        // Use the active handle's movement to calculate uniform zoom.
        const movementX = localX * dirX;
        const movementY = localY * dirY;

        const activeAxes = (dirX !== 0 ? 1 : 0) +
                            (dirY !== 0 ? 1 : 0);

        const zoomDelta =
            (movementX + movementY) / activeAxes;

        const scaleFactor = Math.max(
            0.05,
            1 + zoomDelta / Math.max(
            startLayer.width,
            startLayer.height
            ) * 2
        );

        const newWidth = Math.max(
            20,
            startLayer.width * scaleFactor
        );

        const newHeight = Math.max(
            20,
            startLayer.height * scaleFactor
        );

        updates = {
            width: newWidth,
            height: newHeight,
            x: centerX - newWidth / 2,
            y: centerY - newHeight / 2
        };
        }

      if (Object.values(updates).every(Number.isFinite)) {
        const targetId = startLayer.id;

        setLayers((previous) =>
          previous.map((layer) =>
            layer.id === targetId
              ? { ...layer, ...updates }
              : layer
          )
        );
      }

      if (current.ending) {
        interactionRef.current = null;
        pendingTransformRef.current = null;
      }
    });
  };

  const handleTransformEnd = (event) => {
    const interaction = interactionRef.current;

    if (
      !interaction ||
      interaction.pointerId !== event.pointerId
    ) {
      return;
    }

    // Queue the final pointer position before ending the interaction.
    handleTransformMove(event);
    interaction.ending = true;
  };

  return {
    handleTransformStart,
    handleTransformMove,
    handleTransformEnd
  };
}
