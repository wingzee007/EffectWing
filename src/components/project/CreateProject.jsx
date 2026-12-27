import "../../styles/createProject.css";
import { useState } from "react";
import { X } from "lucide-react";

function CreateProject({ isOpen, onClose, onCreateProject }) {
  const [projectName, setProjectName] = useState("");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1920);
  const [resolution, setResolution] = useState("1080");
  const [background, setBackground] = useState("#000000");
  const [customColor, setCustomColor] = useState("#ffffff");

  if (!isOpen) return null;

  const aspectRatios = [
    { name: "9:16", width: 720, height: 1280 },
    { name: "16:9", width: 1280, height: 720 },
    { name: "4:5", width: 1080, height: 1350 },
    { name: "1:1", width: 1080, height: 1080 },
    { name: "4:3", width: 1440, height: 1080 },
    { name: "Custom" }
  ];

 const handleRatioChange = (ratio) => {
  setAspectRatio(ratio.name);

  if (ratio.name !== "Custom") {
    const baseShortSide = Math.min(
      ratio.width,
      ratio.height
    );

    const multiplier = Number(resolution) / baseShortSide;

    setWidth(Math.round(ratio.width * multiplier));
    setHeight(Math.round(ratio.height * multiplier));
  }
};

const handleResolutionChange = (value) => {
  setResolution(value);

  const selectedRatio = aspectRatios.find(
    (ratio) => ratio.name === aspectRatio
  );

  if (selectedRatio && selectedRatio.name !== "Custom") {
    const baseShortSide = Math.min(
      selectedRatio.width,
      selectedRatio.height
    );

    const multiplier = Number(value) / baseShortSide;

    setWidth(
      Math.round(selectedRatio.width * multiplier)
    );

    setHeight(
      Math.round(selectedRatio.height * multiplier)
    );
  }
};

  const handleCreate = () => {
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
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="Untitled Project (automatic name)"
          />
        </div>

        {/* Aspect Ratio */}
        <div className="project-setting">
          <label>Aspect Ratio</label>

          <div className="aspect-ratio-options">
            {aspectRatios.map((ratio) => (
              <button
                key={ratio.name}
                className={
                  aspectRatio === ratio.name ? "selected" : ""
                }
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
                value={width}
                onChange={(e) => {
                  setWidth(e.target.value);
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
                value={height}
                onChange={(e) => {
                  setHeight(e.target.value);
                  setAspectRatio("Custom");
                }}
              />
            </div>
          </div>
        </div>

        {/* Resolution */}
        <div className="project-setting">
          <label>Resolution</label>

          <select
            value={resolution}
            onChange={(e) => handleResolutionChange(e.target.value)}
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
            onChange={(e) => setBackground(e.target.value)}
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
              onChange={(e) => setCustomColor(e.target.value)}
            />
          )}
        </div>

        {/* Actions */}
        <div className="create-project-actions">
          <button className="cancel-btn" onClick={onClose}>
            Cancel
          </button>

          <button
            className="create-btn"
            onClick={handleCreate}
            disabled={
              !Number.isFinite(Number(width)) ||
              !Number.isFinite(Number(height)) ||
              Number(width) <= 0 ||
              Number(height) <= 0 ||
              Number(width) > 8192 ||
              Number(height) > 8192
            }
          >
            Create Project
          </button>
        </div>

      </div>
    </div>
  );
}

export default CreateProject;
