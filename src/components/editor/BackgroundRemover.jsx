
import { useEffect, useRef, useState } from "react";
import {
  Upload,
  Download,
  Scissors,
  RefreshCw,
  CheckCircle2,
  LoaderCircle,
  Image as ImageIcon
} from "lucide-react";

import { pipeline } from "@huggingface/transformers";
import "../../styles/background-remover.css";

const MAX_DIMENSION = 8192;
const MAX_PIXELS = 40000000;
const MODEL_ID = "Orangebot/ormbg-ONNX";

let removerPromise = null;

function getBackgroundRemover(onProgress) {
  if (!removerPromise) {
    removerPromise = pipeline("background-removal", MODEL_ID, {
      device: "wasm",
      dtype: "uint8",
      progress_callback: onProgress
    }).catch((error) => {
      removerPromise = null;
      throw error;
    });
  }

  return removerPromise;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to load this image."));
    };

    image.src = url;
  });
}

function BackgroundRemover({ onClose, onApply }) {
  const fileInputRef = useRef(null);
  const outputUrlRef = useRef(null);
  const previewUrlRef = useRef(null);
  const requestRef = useRef(0);
  const processingRef = useRef(false);
  const dragCounterRef = useRef(0);

  const [file, setFile] = useState(null);
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [output, setOutput] = useState(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      requestRef.current += 1;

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

    if (isProcessing || processingRef.current) return;

    if (!selectedFile.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    requestRef.current += 1;
    const requestId = requestRef.current;

    setError("");
    clearOutput();
    clearPreview();

    setFile(null);
    setImage(null);
    setProgress(0);

    try {
      const loadedImage = await loadImage(selectedFile);

      if (requestId !== requestRef.current) return;

      const width = loadedImage.naturalWidth;
      const height = loadedImage.naturalHeight;

      if (
        !width ||
        !height ||
        width > MAX_DIMENSION ||
        height > MAX_DIMENSION ||
        width * height > MAX_PIXELS
      ) {
        throw new Error(
          "Image too large. Maximum side is 8192 px and maximum total pixels are 40 million."
        );
      }

      const url = URL.createObjectURL(selectedFile);
      previewUrlRef.current = url;

      setFile(selectedFile);
      setImage(loadedImage);
      setPreviewUrl(url);
    } catch (err) {
      if (requestId !== requestRef.current) return;

      setError(err.message || "Unable to open image.");
    }
  };

  // ========================================
  // DRAG AND DROP
  // ========================================

  const handleDragEnter = (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (isProcessing || processingRef.current) return;

    if (event.dataTransfer?.types?.includes("Files")) {
      dragCounterRef.current += 1;
      setIsDragging(true);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounterRef.current -= 1;

    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounterRef.current = 0;
    setIsDragging(false);

    if (isProcessing || processingRef.current) return;

    const droppedFile = event.dataTransfer?.files?.[0];

    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  // ========================================
  // REMOVE BACKGROUND
  // ========================================

  const handleRemoveBackground = async () => {
    if (!file || !image || !previewUrl || processingRef.current) {
      return;
    }

    processingRef.current = true;

    const requestId = requestRef.current;

    setError("");
    setIsProcessing(true);
    setProgress(0);
    clearOutput();

    try {
      const remover = await getBackgroundRemover((info) => {
        if (requestId !== requestRef.current) return;

        if (typeof info?.progress === "number") {
          setProgress(
            Math.min(100, Math.round(info.progress))
          );
        }
      });

      if (requestId !== requestRef.current) return;

      const result = await remover(previewUrl);

      if (requestId !== requestRef.current) return;

      const processedImage = Array.isArray(result)
        ? result[0]
        : result;

      if (
        !processedImage ||
        typeof processedImage.toBlob !== "function"
      ) {
        throw new Error(
          "Unsupported output returned by the AI model."
        );
      }

      const blob = await processedImage.toBlob();

      if (!blob || !blob.size) {
        throw new Error(
          "Background removal produced an empty image."
        );
      }

      if (requestId !== requestRef.current) return;

      const url = URL.createObjectURL(blob);
      outputUrlRef.current = url;

      setOutput({
        blob,
        url,
        width: processedImage.width || image.naturalWidth,
        height: processedImage.height || image.naturalHeight
      });
    } catch (err) {
      if (requestId !== requestRef.current) return;

      console.error("Background removal error:", err);
      setError(err.message || "Background removal failed.");
    } finally {
      if (requestId === requestRef.current) {
        setIsProcessing(false);
      }

      processingRef.current = false;
    }
  };

  const handleDownload = () => {
    if (!output || !file) return;

    const baseName = file.name.replace(/\.[^.]+$/, "");

    const link = document.createElement("a");
    link.href = output.url;
    link.download = `${baseName}-no-background.png`;

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleApply = () => {
    if (!output || !onApply) return;

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") return;

      onApply({
        src: reader.result,
        width: output.width,
        height: output.height
      });
    };

    reader.onerror = () => {
      setError("Unable to prepare the image.");
    };

    reader.readAsDataURL(output.blob);
  };

  const handleReset = () => {
    requestRef.current += 1;

    clearOutput();
    clearPreview();

    setFile(null);
    setImage(null);
    setError("");
    setProgress(0);
    setIsProcessing(false);
    setIsDragging(false);

    dragCounterRef.current = 0;
    processingRef.current = false;

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className={`background-remover-workspace${isDragging ? " is-dragging" : ""}`}>

      <header className="background-remover-header">
        <div className="background-remover-header-title">
          <Scissors size={19} />
          <h2>Background Remover</h2>
        </div>

        {onClose && (
          <button
            type="button"
            className="background-remover-back"
            onClick={onClose}
          >
            Back
          </button>
        )}
      </header>

      <main
        className="background-remover-content"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >

        {!file ? (
          <button
            type="button"
            className="background-remover-upload"
            onClick={() => fileInputRef.current?.click()}
          >
            <span className="background-remover-upload-icon">
              <Upload size={30} />
            </span>

            <strong>Choose an image</strong>

            <span>
              Upload an image to remove its background automatically.
            </span>

            <span className="background-remover-upload-hint">
              Or drag and drop an image here
            </span>

            <span className="background-remover-upload-hint">
              JPG, PNG, WebP and other supported image formats
            </span>
          </button>
        ) : (
          <section className="background-remover-image-section">

            <div className="background-remover-section-heading">
              <div>
                <h3>Background Removal</h3>
                <p>{file.name}</p>
              </div>

              <button
                type="button"
                className="background-remover-change-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
              >
                Change image
              </button>
            </div>

            <div className="background-remover-preview-grid">

              <div className="background-remover-preview-card">
                <div className="background-remover-preview-heading">
                  Original
                </div>

                <div className="background-remover-preview-image">
                  <img
                    src={previewUrl}
                    alt="Original image"
                  />
                </div>
              </div>

              <div className="background-remover-preview-card">
                <div className="background-remover-preview-heading">
                  Background Removed
                </div>

                <div className="background-remover-preview-image transparent-preview">
                  {output ? (
                    <img
                      src={output.url}
                      alt="Image with transparent background"
                    />
                  ) : (
                    <div className="background-remover-empty">
                      <ImageIcon size={30} />
                      <span>Result will appear here</span>
                    </div>
                  )}
                </div>
              </div>

            </div>

            {isProcessing && (
              <div className="background-remover-progress">
                <div className="background-remover-progress-text">
                  <LoaderCircle size={16} />
                  <span>Processing image with AI...</span>
                  <strong>{progress}%</strong>
                </div>

                <div className="background-remover-progress-track">
                  <div
                    className="background-remover-progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {output && (
              <div className="background-remover-success">
                <CheckCircle2 size={18} />
                Background removed successfully.
              </div>
            )}

            <div className="background-remover-actions">

              <button
                type="button"
                className="background-remover-reset-btn"
                onClick={handleReset}
                disabled={isProcessing}
              >
                <RefreshCw size={15} />
                Start Over
              </button>

              {!output ? (
                <button
                  type="button"
                  className="background-remover-primary"
                  onClick={handleRemoveBackground}
                  disabled={isProcessing || !image}
                >
                  <Scissors size={17} />
                  {isProcessing
                    ? "Removing..."
                    : "Remove Background"}
                </button>
              ) : (
                <button
                  type="button"
                  className="background-remover-primary"
                  onClick={handleDownload}
                >
                  <Download size={17} />
                  Download PNG
                </button>
              )}

            </div>

            {output && onApply && (
              <button
                type="button"
                className="background-remover-apply"
                onClick={handleApply}
              >
                <CheckCircle2 size={17} />
                Apply to Editor
              </button>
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

        {error && (
          <div className="background-remover-error" role="alert">
            {error}
          </div>
        )}

        {isDragging && (
          <div className="background-remover-drop-overlay">
            <div className="background-remover-drop-message">
              <Upload size={25} />
              <strong>Drop image to upload</strong>
              <span>Your image will be loaded here</span>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

export default BackgroundRemover;
