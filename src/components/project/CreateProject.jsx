
import "../../styles/createProject.css";
import { useState } from "react";
import { X } from "lucide-react";

const MAX_DIMENSION = 8192;
const MAX_PIXELS = 40000000;

const ASPECT_RATIOS = [
  { name: "9:16", width: 720, height: 1280 },
  { name: "16:9", width: 1280, height: 720 },
  { name: "4:5", width: 1080, height: 1350 },
  { name: "1:1", width: 1080, height: 1080 },
  { name: "4:3", width: 1440, height: 1080 },
  { name: "Custom" }
];

function calculateDimensions(ratio, resolution) {
  if (!ratio || ratio.name === "Custom") {
    return null;
  }

  const targetLongSide = Number(resolution);
  const ratioLongSide = Math.max(ratio.width, ratio.height);

  const scale = targetLongSide / ratioLongSide;

  return {
    width: Math.max(1, Math.round(ratio.width * scale)),
    height: Math.max(1, Math.round(ratio.height * scale))
  };
}

function validateDimensions(width, height) {
  const numericWidth = Number(width);
  const numericHeight = Number(height);

  if (
    !Number.isInteger(numericWidth) ||
    !Number.isInteger(numericHeight) ||
    numericWidth <= 0 ||
    numericHeight <= 0
  ) {
    return "Enter valid positive whole-number dimensions.";
  }

  if (
    numericWidth > MAX_DIMENSION ||
    numericHeight > MAX_DIMENSION
  ) {
    return `Canvas dimensions cannot exceed ${MAX_DIMENSION}px per side.`;
  }

  if (numericWidth * numericHeight > MAX_PIXELS) {
    return "Canvas resolution is too large. Reduce the dimensions.";
  }

  return "";
}

function CreateProject({ isOpen, onClose, onCreateProject }) {
  const [projectName, setProjectName] = useState("");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1920);
  const [resolution, setResolution] = useState("1080");
  const [background, setBackground] = useState("#000000");
  const [customColor, setCustomColor] = useState("#ffffff");

  if (!isOpen) return null;

  // ========================================
  // ASPECT RATIO
  // ========================================

  const handleRatioChange = (ratio) => {
    setAspectRatio(ratio.name);

    if (ratio.name === "Custom") return;

    const dimensions = calculateDimensions(
      ratio,
      resolution
    );

    if (dimensions) {
      setWidth(dimensions.width);
      setHeight(dimensions.height);
    }
  };

  // ========================================
  // RESOLUTION
  // ========================================

  const handleResolutionChange = (value) => {
    setResolution(value);

    const selectedRatio = ASPECT_RATIOS.find(
      (ratio) => ratio.name === aspectRatio
    );

    if (!selectedRatio || selectedRatio.name === "Custom") {
      return;
    }

    const dimensions = calculateDimensions(
      selectedRatio,
      value
    );

    if (dimensions) {
      setWidth(dimensions.width);
      setHeight(dimensions.height);
    }
  };

  // ========================================
  // DIMENSION VALIDATION
  // ========================================

  const dimensionError = validateDimensions(width, height);

  // ========================================
  // CREATE PROJECT
  // ========================================

  const handleCreate = () => {
    if (dimensionError) return;

    const project = {
      id: crypto.randomUUID(),
      name: projectName.trim(),
      width: Number(width),
      height: Number(height),
      aspectRatio,
      background:
        background === "custom" ? customColor : background,
      createdAt: new Date().toISOString()
    };

    onCreateProject(project);
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="create-project-overlay">

      <div className="create-project-modal">

        {/* Header */}
        <div className="create-project-header">
          <h2>Create New Project</h2>

          <button onClick={onClose} aria-label="Close">
            <X size={22} />
          </button>
        </div>

        {/* Project Name */}
        <div className="project-setting">
          <label>Project Name</label>

          <input
            type="text"
            value={projectName}
            maxLength={100}
            onChange={(event) =>
              setProjectName(event.target.value)
            }
            placeholder="Untitled Project (automatic name)"
          />
        </div>

        {/* Aspect Ratio */}
        <div className="project-setting">
          <label>Aspect Ratio</label>

          <div className="aspect-ratio-options">
            {ASPECT_RATIOS.map((ratio) => (
              <button
                key={ratio.name}
                type="button"
                className={
                  aspectRatio === ratio.name ? "selected" : ""
                }
                aria-pressed={aspectRatio === ratio.name}
                onClick={() => handleRatioChange(ratio)}
              >
                {ratio.name}
              </button>
            ))}
          </div>
        </div>

        {/* Dimensions */}
        <div className="project-setting">
          <label>Canvas Dimensions (px)</label>

          <div className="dimension-inputs">
            <div>
              <span>Width</span>

              <input
                type="number"
                min="1"
                max={MAX_DIMENSION}
                step="1"
                value={width}
                onChange={(event) => {
                  setWidth(event.target.value);
                  setAspectRatio("Custom");
                }}
              />
            </div>

            <span className="dimension-separator">×</span>

            <div>
              <span>Height</span>

              <input
                type="number"
                min="1"
                max={MAX_DIMENSION}
                step="1"
                value={height}
                onChange={(event) => {
                  setHeight(event.target.value);
                  setAspectRatio("Custom");
                }}
              />
            </div>
          </div>

          {dimensionError && (
            <p className="dimension-error" role="alert">
              {dimensionError}
            </p>
          )}
        </div>

        {/* Resolution */}
        <div className="project-setting">
          <label>Resolution</label>

          <select
            value={resolution}
            onChange={(event) =>
              handleResolutionChange(event.target.value)
            }
          >
            <option value="720">720p</option>
            <option value="1080">1080p</option>
            <option value="1440">1440p</option>
            <option value="2560">2K</option>
          </select>
        </div>

        {/* Background */}
        <div className="project-setting">
          <label>Background</label>

          <select
            value={background}
            onChange={(event) =>
              setBackground(event.target.value)
            }
          >
            <option value="transparent">Transparent</option>
            <option value="#000000">Black</option>
            <option value="#ffffff">White</option>
            <option value="custom">Custom Colour</option>
          </select>

          {background === "custom" && (
            <input
              type="color"
              value={customColor}
              onChange={(event) =>
                setCustomColor(event.target.value)
              }
            />
          )}
        </div>

        {/* Actions */}
        <div className="create-project-actions">
          <button
            className="cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            className="create-btn"
            onClick={handleCreate}
            disabled={Boolean(dimensionError)}
          >
            Create Project
          </button>
        </div>

      </div>
    </div>
  );
}

export default CreateProject;
