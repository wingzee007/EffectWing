
import { useRef, useState } from "react";

import {
  Move,
  RotateCw,
  Scaling,
  Lock,
  Unlock,
  FlipHorizontal,
  FlipVertical
} from "lucide-react";

function TransformPanel({
  layer,
  onUpdateLayer,
  coordinateScale = 1
}) {
  const [activeMode, setActiveMode] = useState("move");
  const [aspectLocked, setAspectLocked] = useState(false);

  const [xDraft, setXDraft] = useState(String(layer?.x ?? 0));
  const [yDraft, setYDraft] = useState(String(layer?.y ?? 0));

  const moveRef = useRef(null);
  const scaleRef = useRef(null);

  if (!layer) {
    return (
      <section className="transform-dock">
        <div className="transform-empty">
          <Move size={22} />
          <p>Select an image layer to transform.</p>
        </div>
      </section>
    );
  }

  // SAFE VALUE HELPERS

  const clamp = (value, min, max, fallback) => {
    const number = Number(value);

    if (!Number.isFinite(number)) return fallback;

    return Math.min(max, Math.max(min, number));
  };

  const opacity = clamp(layer.opacity ?? 1, 0, 1, 1);
  const opacityPercent = Math.round(opacity * 100);

  const update = (property, value) => {
    if (typeof onUpdateLayer !== "function") return;

    onUpdateLayer({ [property]: value });
  };

  const updateDimensions = (
    width,
    height,
    fixedCenterX =
      Number(layer.x || 0) + Number(layer.width || 1) / 2,
    fixedCenterY =
      Number(layer.y || 0) + Number(layer.height || 1) / 2
  ) => {
    const safeWidth = Number(width);
    const safeHeight = Number(height);

    if (
      !Number.isFinite(safeWidth) ||
      !Number.isFinite(safeHeight)
    ) {
      return;
    }

    const nextWidth = Math.max(1, safeWidth);
    const nextHeight = Math.max(1, safeHeight);

    onUpdateLayer?.({
      width: nextWidth,
      height: nextHeight,
      x: fixedCenterX - nextWidth / 2,
      y: fixedCenterY - nextHeight / 2
    });
  };

  // MOVE CONTROL

  const updatePosition = (x, y) => {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return;
    }

    onUpdateLayer?.({ x, y });
  };

  const handleMoveStart = (event) => {
    event.preventDefault();

    const safeScale =
      Number.isFinite(coordinateScale) && coordinateScale > 0
        ? coordinateScale
        : 1;

    moveRef.current = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      pointerY: event.clientY,
      startX: Number(layer.x) || 0,
      startY: Number(layer.y) || 0,
      coordinateScale: safeScale
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      moveRef.current = null;
    }
  };

  const handleMove = (event) => {
    const start = moveRef.current;

    if (
      !start ||
      start.pointerId !== event.pointerId
    ) {
      return;
    }

    const dx =
      (event.clientX - start.pointerX) *
      start.coordinateScale;

    const dy =
      (event.clientY - start.pointerY) *
      start.coordinateScale;

    updatePosition(
      start.startX + dx,
      start.startY + dy
    );
  };

  const handleMoveEnd = (event) => {
    if (
      moveRef.current &&
      moveRef.current.pointerId === event.pointerId
    ) {
      moveRef.current = null;
    }
  };

  const commitPositionInput = (axis, value) => {
    if (value.trim() === "") {
      const fallback = Number(layer[axis]) || 0;

      if (axis === "x") {
        setXDraft(String(fallback));
      } else {
        setYDraft(String(fallback));
      }

      return;
    }

    const number = Number(value);

    if (!Number.isFinite(number)) return;

    update(axis, number);

    if (axis === "x") {
      setXDraft(String(number));
    } else {
      setYDraft(String(number));
    }
  };

  // ROTATION DIAL

  const handleRotation = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = event.clientX - centerX;
    const dy = event.clientY - centerY;

    let angle =
      Math.atan2(dy, dx) * (180 / Math.PI) + 90;

    angle = (angle + 360) % 360;

    update("rotation", Math.round(angle));
  };

  const handleRotationStart = (event) => {
    event.preventDefault();

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn(
        "Unable to capture rotation pointer:",
        error
      );
    }

    handleRotation(event);
  };

  // SCALE CONTROL

  const handleScaleStart = (event) => {
    event.preventDefault();

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn(
        "Unable to capture scale pointer:",
        error
      );
    }

    scaleRef.current = {
      pointerId: event.pointerId,
      pointerX: event.clientX,
      width: Number(layer.width) || 1,
      height: Number(layer.height) || 1,
      centerX:
        (Number(layer.x) || 0) +
        (Number(layer.width) || 1) / 2,
      centerY:
        (Number(layer.y) || 0) +
        (Number(layer.height) || 1) / 2
    };
  };

  const handleScale = (event) => {
    const start = scaleRef.current;

    if (
      !start ||
      start.pointerId !== event.pointerId
    ) {
      return;
    }

    const dx = event.clientX - start.pointerX;

    // Smooth proportional zoom.

    const factor = clamp(
      Math.exp(dx * 0.004),
      0.05,
      20,
      1
    );

    updateDimensions(
      start.width * factor,
      start.height * factor,
      start.centerX,
      start.centerY
    );
  };

  const handleScaleEnd = (event) => {
    if (
      scaleRef.current &&
      scaleRef.current.pointerId === event.pointerId
    ) {
      scaleRef.current = null;
    }
  };

  // DIMENSION INPUTS

  const handleDimensionChange = (property, value) => {
    if (value === "") return;

    const parsed = Number(value);

    if (!Number.isFinite(parsed) || parsed <= 0) {
      return;
    }

    const number = Math.max(1, parsed);

    if (!aspectLocked) {
      update(property, number);
      return;
    }

    const ratio =
      layer.height > 0 && layer.width > 0
        ? layer.width / layer.height
        : 1;

    if (property === "width") {
      updateDimensions(number, number / ratio);
    } else {
      updateDimensions(number * ratio, number);
    }
  };

  // OPACITY CONTROL

  const handleOpacityChange = (event) => {
    const percentage = clamp(
      event.target.value,
      0,
      100,
      100
    );

    update("opacity", percentage / 100);
  };

  const rotation = Number(layer.rotation) || 0;

  const modes = [
    { id: "move", label: "Move", icon: Move },
    { id: "rotate", label: "Rotate", icon: RotateCw },
    { id: "scale", label: "Scale", icon: Scaling }
  ];

  return (
    <section className="transform-dock">

      {/* OPACITY CONTROL */}

      <div
        className="transform-opacity-control"
        style={{
          padding: "12px 16px",
          borderBottom: "1px solid var(--border-color, #333)",
          display: "flex",
          flexDirection: "column",
          gap: "10px"
        }}
      >
        <div
          className="transform-opacity-heading"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <strong>Layer Opacity</strong>

          <span>{opacityPercent}%</span>
        </div>

        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={opacityPercent}
          onChange={handleOpacityChange}
          aria-label="Layer opacity"
          title={`Layer opacity: ${opacityPercent}%`}
          style={{
            width: "100%",
            cursor: "pointer"
          }}
        />
      </div>

      {/* MODE TABS */}

      <div className="transform-mode-tabs">
        {modes.map((mode) => {
          const Icon = mode.icon;

          return (
            <button
              type="button"
              key={mode.id}
              className={activeMode === mode.id ? "active" : ""}
              onClick={() => setActiveMode(mode.id)}
            >
              <Icon size={18} />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      {/* MOVE */}

      {activeMode === "move" && (
        <div className="transform-mode-content move-content">

          <div
            className="move-pad"
            onPointerDown={handleMoveStart}
            onPointerMove={handleMove}
            onPointerUp={handleMoveEnd}
            onPointerCancel={handleMoveEnd}
            onLostPointerCapture={handleMoveEnd}
          >
            <Move size={30} />
            <strong>MOVE LAYER</strong>
            <span>Swipe in any direction</span>
          </div>

          <div className="transform-side-values move-side-values">

            <label>
              X

              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={xDraft}
                onChange={(event) =>
                  setXDraft(event.target.value)
                }
                onBlur={() =>
                  commitPositionInput("x", xDraft)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.currentTarget.blur();
                  }
                }}
              />
            </label>

            <label>
              Y

              <input
                type="number"
                step="any"
                inputMode="decimal"
                value={yDraft}
                onChange={(event) =>
                  setYDraft(event.target.value)
                }
                onBlur={() =>
                  commitPositionInput("y", yDraft)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.currentTarget.blur();
                  }
                }}
              />
            </label>

          </div>
        </div>
      )}

      {/* ROTATE */}

      {activeMode === "rotate" && (
        <div className="transform-mode-content rotate-content">

          <div
            className="rotation-dial"
            onPointerDown={handleRotationStart}
            onPointerMove={(event) => {
              if (event.buttons === 1) {
                handleRotation(event);
              }
            }}
          >
            <div className="rotation-dial-ring" />

            <div
              className="rotation-dial-indicator"
              style={{
                transform: `rotate(${rotation}deg)`
              }}
            >
              <div className="rotation-dial-knob" />
            </div>

            <div className="rotation-dial-value">
              <strong>{Math.round(rotation)}°</strong>
            </div>
          </div>

          <div className="rotation-side-values">

            <label>
              Angle

              <input
                type="number"
                min="0"
                max="360"
                value={Math.round(rotation)}
                onChange={(event) => {
                  if (event.target.value === "") return;

                  update(
                    "rotation",
                    clamp(event.target.value, 0, 360, 0)
                  );
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => update("rotation", 0)}
            >
              Reset
            </button>

          </div>
        </div>
      )}

      {/* SCALE */}

      {activeMode === "scale" && (
        <div className="transform-mode-content scale-content">

          <div
            className="scale-swipe"
            onPointerDown={handleScaleStart}
            onPointerMove={handleScale}
            onPointerUp={handleScaleEnd}
            onPointerCancel={handleScaleEnd}
            onLostPointerCapture={handleScaleEnd}
          >
            <Scaling size={30} />
            <strong>SWIPE TO SCALE</strong>
            <span>← Smaller&nbsp;&nbsp;&nbsp; Larger →</span>
          </div>

          <div className="transform-side-values">

            <div className="scale-heading">
              <span>Dimensions</span>

              <button
                type="button"
                className={aspectLocked ? "locked" : ""}
                onClick={() =>
                  setAspectLocked((previous) => !previous)
                }
                title="Maintain aspect ratio"
              >
                {aspectLocked ? (
                  <Lock size={15} />
                ) : (
                  <Unlock size={15} />
                )}
              </button>
            </div>

            <label>
              Width

              <input
                type="number"
                min="1"
                value={Math.round(Number(layer.width) || 1)}
                onChange={(event) =>
                  handleDimensionChange(
                    "width",
                    event.target.value
                  )
                }
              />
            </label>

            <label>
              Height

              <input
                type="number"
                min="1"
                value={Math.round(Number(layer.height) || 1)}
                onChange={(event) =>
                  handleDimensionChange(
                    "height",
                    event.target.value
                  )
                }
              />
            </label>

          </div>

          <div className="transform-flips">

            <button
              type="button"
              className={layer.flipX ? "active" : ""}
              onClick={() => update("flipX", !layer.flipX)}
            >
              <FlipHorizontal size={17} />
              Flip H
            </button>

            <button
              type="button"
              className={layer.flipY ? "active" : ""}
              onClick={() => update("flipY", !layer.flipY)}
            >
              <FlipVertical size={17} />
              Flip V
            </button>

          </div>

        </div>
      )}

    </section>
  );
}

export default TransformPanel;
