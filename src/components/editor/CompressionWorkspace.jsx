import { useEffect, useRef, useState } from "react";
import {
  Upload,
  Download,
  Minimize2,
  RefreshCw,
  CheckCircle2
} from "lucide-react";

import "../../styles/compression.css";

const MAX_DIMENSION = 8192;
const MAX_PIXELS = 40000000;

const FORMATS = [
  { id: "image/jpeg", label: "JPEG" },
  { id: "image/webp", label: "WebP" },
  { id: "image/png", label: "PNG" }
];

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";

  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return `${(bytes / 1024).toFixed(1)} KB`;
}

function getFileExtension(type) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/webp") return "webp";
  return "png";
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Unable to load this image."));
    };

    image.src = objectUrl;
  });
}

function CompressionWorkspace({ onClose }) {
  const fileInputRef = useRef(null);
  const outputUrlRef = useRef(null);
  const previewUrlRef = useRef(null);
  const dragDepthRef = useRef(0);

  const [file, setFile] = useState(null);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [format, setFormat] = useState("image/jpeg");
  const [quality, setQuality] = useState(80);

  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [keepRatio, setKeepRatio] = useState(true);

  const [originalDimensions, setOriginalDimensions] = useState({
    width: 0,
    height: 0
  });

  const [output, setOutput] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (outputUrlRef.current) {
        URL.revokeObjectURL(outputUrlRef.current);
      }

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearOutput = () => {
    if (outputUrlRef.current) {
      URL.revokeObjectURL(outputUrlRef.current);
      outputUrlRef.current = null;
    }

    setOutput(null);
  };

  const clearPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setPreviewUrl(null);
  };

  const handleFileSelect = async (selectedFile) => {
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    setError("");
    clearOutput();

    try {
      const loadedImage = await loadImage(selectedFile);

      const imageWidth = loadedImage.naturalWidth;
      const imageHeight = loadedImage.naturalHeight;

      if (!imageWidth || !imageHeight) {
        throw new Error("Invalid image dimensions.");
      }

      const nextPreviewUrl = URL.createObjectURL(selectedFile);

      clearPreview();

      previewUrlRef.current = nextPreviewUrl;

      setFile(selectedFile);
      setImage(loadedImage);
      setPreviewUrl(nextPreviewUrl);

      setOriginalDimensions({
        width: imageWidth,
        height: imageHeight
      });

      setWidth(String(imageWidth));
      setHeight(String(imageHeight));
    } catch (err) {
      setError(err.message || "Unable to open image.");
    }
  };

  // ========================================
  // DRAG AND DROP
  // ========================================

  const hasDraggedFiles = (event) => {
    return Array.from(event.dataTransfer?.types || []).includes(
      "Files"
    );
  };

  const handleDragEnter = (event) => {
    if (!hasDraggedFiles(event)) return;

    event.preventDefault();
    event.stopPropagation();

    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event) => {
    if (!hasDraggedFiles(event)) return;

    event.preventDefault();
    event.stopPropagation();

    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event) => {
    if (!hasDraggedFiles(event)) return;

    event.preventDefault();
    event.stopPropagation();

    dragDepthRef.current = Math.max(
      0,
      dragDepthRef.current - 1
    );

    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();

    dragDepthRef.current = 0;
    setIsDragging(false);

    const droppedFile = event.dataTransfer?.files?.[0];

    if (!droppedFile) return;

    handleFileSelect(droppedFile);
  };

  // ========================================
  // DIMENSION CONTROLS
  // ========================================

  const handleWidthChange = (value) => {
    setWidth(value);

    if (!keepRatio || !originalDimensions.width) return;

    const nextWidth = Number(value);

    if (Number.isFinite(nextWidth) && nextWidth > 0) {
      setHeight(
        String(
          Math.round(
            nextWidth *
              originalDimensions.height /
              originalDimensions.width
          )
        )
      );
    }

    clearOutput();
  };

  const handleHeightChange = (value) => {
    setHeight(value);

    if (!keepRatio || !originalDimensions.height) return;

    const nextHeight = Number(value);

    if (Number.isFinite(nextHeight) && nextHeight > 0) {
      setWidth(
        String(
          Math.round(
            nextHeight *
              originalDimensions.width /
              originalDimensions.height
          )
        )
      );
    }

    clearOutput();
  };

  const handleKeepRatioChange = (checked) => {
    setKeepRatio(checked);

    if (checked && originalDimensions.width) {
      const currentWidth = Number(width);

      if (Number.isFinite(currentWidth) && currentWidth > 0) {
        setHeight(
          String(
            Math.round(
              currentWidth *
                originalDimensions.height /
                originalDimensions.width
            )
          )
        );
      }
    }

    clearOutput();
  };

  // ========================================
  // COMPRESSION
  // ========================================

  const handleCompress = async () => {
    if (!file || !image) {
      setError("Select an image first.");
      return;
    }

    const outputWidth = Number(width);
    const outputHeight = Number(height);

    if (
      !Number.isInteger(outputWidth) ||
      !Number.isInteger(outputHeight) ||
      outputWidth < 1 ||
      outputHeight < 1 ||
      outputWidth > MAX_DIMENSION ||
      outputHeight > MAX_DIMENSION ||
      outputWidth * outputHeight > MAX_PIXELS
    ) {
      setError(
        "Enter valid dimensions. Maximum side: 8192 px and maximum total pixels: 40 million."
      );
      return;
    }

    setError("");
    setIsCompressing(true);
    clearOutput();

    try {
      const canvas = document.createElement("canvas");

      canvas.width = outputWidth;
      canvas.height = outputHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Canvas is not supported by this browser.");
      }

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";

      context.drawImage(
        image,
        0,
        0,
        outputWidth,
        outputHeight
      );

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(
                new Error("Image compression failed.")
              );
            }
          },
          format,
          quality / 100
        );
      });

      if (blob.type !== format) {
        throw new Error(
          `${format === "image/webp" ? "WebP" : "Requested format"} export is not supported by this browser.`
        );
      }

      const url = URL.createObjectURL(blob);
      outputUrlRef.current = url;

      setOutput({
        blob,
        url,
        width: outputWidth,
        height: outputHeight,
        format: blob.type
      });
    } catch (err) {
      setError(err.message || "Compression failed.");
    } finally {
      setIsCompressing(false);
    }
  };

  // ========================================
  // DOWNLOAD
  // ========================================

  const handleDownload = () => {
    if (!output || !file) return;

    const link = document.createElement("a");

    const baseName = file.name.replace(/\.[^.]+$/, "");
    const extension = getFileExtension(output.format);

    link.href = output.url;
    link.download = `${baseName}-compressed.${extension}`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // ========================================
  // RESET
  // ========================================

  const handleReset = () => {
    clearOutput();
    clearPreview();

    setFile(null);
    setImage(null);
    setError("");

    setWidth("");
    setHeight("");

    setIsDragging(false);
    dragDepthRef.current = 0;

    setOriginalDimensions({
      width: 0,
      height: 0
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const compressionDifference =
    output && file
      ? (1 - output.blob.size / file.size) * 100
      : 0;

  return (
    <div
      className={`compression-workspace${isDragging ? " is-dragging" : ""}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <header className="compression-header">
        <div className="compression-header-title">
          <Minimize2 size={19} />
          <h2>Image Compression</h2>
        </div>

        {onClose && (
          <button
            type="button"
            className="compression-back-btn"
            onClick={onClose}
          >
            Back
          </button>
        )}
      </header>

      <main className="compression-content">

        {!file ? (
          <button
            type="button"
            className="compression-upload-area"
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="compression-upload-icon">
              <Upload size={30} />
            </span>

            <strong>Choose an image</strong>

            <span>
              Select an image from your device to compress.
            </span>

            <span className="compression-upload-hint">
              Or drag and drop an image anywhere in this workspace.
            </span>

            <span className="compression-upload-hint">
              JPG, PNG, WebP and other browser-supported image formats
            </span>
          </button>
        ) : (
          <section className="compression-image-section">

            <div className="compression-section-heading">
              <div>
                <h3>Selected Image</h3>
                <p>{file.name}</p>
              </div>

              <button
                type="button"
                className="compression-change-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isCompressing}
              >
                Change image
              </button>
            </div>

            <div className="compression-preview-grid">

              <div className="compression-preview-card">
                <div className="compression-preview-image">
                  <img
                    src={previewUrl}
                    alt="Original image preview"
                  />
                </div>

                <div className="compression-preview-details">
                  <strong>Original</strong>
                  <span>{formatFileSize(file.size)}</span>
                  <small>
                    {originalDimensions.width} × {originalDimensions.height}
                  </small>
                </div>
              </div>

              {output && (
                <div className="compression-preview-card">
                  <div className="compression-preview-image">
                    <img
                      src={output.url}
                      alt="Compressed image preview"
                    />
                  </div>

                  <div className="compression-preview-details">
                    <strong>Compressed</strong>
                    <span>{formatFileSize(output.blob.size)}</span>
                    <small>
                      {output.width} × {output.height}
                    </small>
                  </div>
                </div>
              )}

            </div>

            {output && (
              <div className="compression-result">
                <CheckCircle2 size={18} />

                <div>
                  <strong>
                    {compressionDifference >= 0
                      ? `${compressionDifference.toFixed(1)}% smaller`
                      : `${Math.abs(compressionDifference).toFixed(1)}% larger`}
                  </strong>

                  <span>
                    {formatFileSize(file.size)} → {formatFileSize(output.blob.size)}
                  </span>
                </div>
              </div>
            )}

          </section>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            handleFileSelect(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        {file && (
          <section className="compression-settings">

            <h3>Compression Settings</h3>

            <div className="compression-setting-group">
              <label htmlFor="compression-format">
                Output Format
              </label>

              <select
                id="compression-format"
                value={format}
                onChange={(event) => {
                  setFormat(event.target.value);
                  clearOutput();
                }}
              >
                {FORMATS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="compression-setting-group">
              <div className="compression-setting-label">
                <label htmlFor="compression-quality">
                  Quality
                </label>

                <strong>
                  {format === "image/png"
                    ? "Lossless"
                    : `${quality}%`}
                </strong>
              </div>

              <input
                id="compression-quality"
                type="range"
                min="10"
                max="100"
                step="1"
                value={quality}
                disabled={format === "image/png"}
                onChange={(event) => {
                  setQuality(Number(event.target.value));
                  clearOutput();
                }}
              />

              <div className="compression-quality-labels">
                <span>Smaller file</span>
                <span>Higher quality</span>
              </div>
            </div>

            <div className="compression-dimensions">

              <div className="compression-setting-label">
                <label>Output Dimensions</label>

                <label className="compression-ratio-control">
                  <input
                    type="checkbox"
                    checked={keepRatio}
                    onChange={(event) =>
                      handleKeepRatioChange(event.target.checked)
                    }
                  />
                  Keep ratio
                </label>
              </div>

              <div className="compression-dimension-inputs">
                <div>
                  <label htmlFor="compression-width">
                    Width (px)
                  </label>

                  <input
                    id="compression-width"
                    type="number"
                    min="1"
                    max={MAX_DIMENSION}
                    value={width}
                    onChange={(event) =>
                      handleWidthChange(event.target.value)
                    }
                  />
                </div>

                <span>×</span>

                <div>
                  <label htmlFor="compression-height">
                    Height (px)
                  </label>

                  <input
                    id="compression-height"
                    type="number"
                    min="1"
                    max={MAX_DIMENSION}
                    value={height}
                    onChange={(event) =>
                      handleHeightChange(event.target.value)
                    }
                  />
                </div>
              </div>

            </div>

            <div className="compression-actions">

              <button
                type="button"
                className="compression-reset-btn"
                onClick={handleReset}
                disabled={isCompressing}
              >
                <RefreshCw size={15} />
                Start Over
              </button>

              <button
                type="button"
                className="compression-run-btn"
                onClick={handleCompress}
                disabled={isCompressing}
              >
                <Minimize2 size={17} />
                {isCompressing ? "Compressing..." : "Compress Image"}
              </button>

            </div>

            {output && (
              <button
                type="button"
                className="compression-download-btn"
                onClick={handleDownload}
              >
                <Download size={17} />
                Download Compressed Image
              </button>
            )}

          </section>
        )}

        {error && (
          <div className="compression-error" role="alert">
            {error}
          </div>
        )}

      </main>

      {isDragging && (
        <div className="compression-drop-overlay">
          <div className="compression-drop-message">
            <Upload size={32} />
            <strong>Drop image to upload</strong>
            <span>Release to load your image</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default CompressionWorkspace;
