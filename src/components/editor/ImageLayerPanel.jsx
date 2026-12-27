
import { useRef } from "react";
import {
  ImagePlus,
  Eye,
  EyeOff,
  Layers,
  X,
  Type,
  Trash2,
  Copy,
} from "lucide-react";

function ImageLayerPanel({
  layers = [],
  selectedLayer,
  onSelectLayer,
  onImportFiles,
  onToggleVisibility,
  onDeleteLayer,
  onDuplicateLayer,
  onReorderLayers,
  onClose
}) {
  const fileInputRef = useRef(null);
  const draggedLayerRef = useRef(null);

  const handleFileChange = (event) => {
    const files = Array.from(event.target.files || []);

    const imageFiles = files.filter((file) =>
      file.type.startsWith("image/")
    );

    if (imageFiles.length > 0) {
      onImportFiles(imageFiles);
    }

    event.target.value = "";
  };

  const handleDragStart = (event, layerId) => {
    draggedLayerRef.current = layerId;

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(layerId));
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (event, targetLayerId) => {
    event.preventDefault();

    const draggedLayerId = draggedLayerRef.current;

    if (
      draggedLayerId === null ||
      draggedLayerId === targetLayerId
    ) {
      draggedLayerRef.current = null;
      return;
    }

    onReorderLayers?.(draggedLayerId, targetLayerId);

    draggedLayerRef.current = null;
  };

  const handleDragEnd = () => {
    draggedLayerRef.current = null;
  };

  return (
    <section className="timeline-layer-panel">
      <div className="timeline-header">
        <div className="timeline-title">
          <Layers size={17} />
          <span>Layers</span>
          <span className="timeline-count">{layers.length}</span>
        </div>

        <div className="timeline-actions">
          <button
            className="timeline-import-btn"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Import images"
            title="Import images"
          >
            <ImagePlus size={18} />
          </button>

          <button
            className="timeline-close-btn"
            onClick={onClose}
            aria-label="Close image panel"
            title="Close image panel"
          >
            <X size={18} />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handleFileChange}
        />
      </div>

      <div className="timeline-track">
        {layers.length > 0 ? (
          layers.map((layer) => (
            <div
              key={layer.id}
              className={`timeline-layer ${
                selectedLayer === layer.id ? "selected" : ""
              }`}
              onClick={() => onSelectLayer(layer.id)}
              onDragStart={(event) =>
                handleDragStart(event, layer.id)
              }
              onDragOver={handleDragOver}
              onDrop={(event) =>
                handleDrop(event, layer.id)
              }
              onDragEnd={handleDragEnd}
              draggable
              title={`${layer.name} — Drag to reorder`}
            >
              <div className="timeline-thumbnail">
                {layer.type === "text" ? (
                  <Type size={17} />
                ) : (
                  <img src={layer.src} alt={layer.name} />
                )}
              </div>

              <span className="timeline-clip-name">
                {layer.name}
              </span>

              <button
                className="timeline-visibility"
                aria-label={
                  layer.visible ? "Hide layer" : "Show layer"
                }
                title={layer.visible ? "Hide layer" : "Show layer"}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleVisibility(layer.id);
                }}
              >
                {layer.visible ? (
                  <Eye size={17} />
                ) : (
                  <EyeOff size={17} />
                )}
              </button>

              <button
                className="timeline-duplicate"
                aria-label={`Duplicate ${layer.name}`}
                title="Duplicate layer"
                onClick={(event) => {
                  event.stopPropagation();
                  onDuplicateLayer(layer.id);
                }}
              >
                <Copy size={17} />
              </button>

              <button
                className="timeline-delete"
                aria-label={`Delete ${layer.name}`}
                title="Delete layer"
                onClick={(event) => {
                  event.stopPropagation();
                  onDeleteLayer(layer.id);
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))
        ) : (
          <div className="timeline-empty">
            <ImagePlus size={18} />
            <span>Add an image or text to get started</span>
          </div>
        )}
      </div>
    </section>
  );
}

export default ImageLayerPanel;
