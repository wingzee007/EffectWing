import { useCallback } from "react";

const MAX_CONCURRENT_IMPORTS = 3;

const createLayerId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `layer-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

// Read an image file as a data URL.
const readImageFile = (file) => {
  return new Promise((resolve) => {
    const reader = new FileReader();

    const cleanup = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
    };

    reader.onload = () => {
      const result = reader.result;
      cleanup();

      resolve(
        typeof result === "string" && result
          ? result
          : null
      );
    };

    reader.onerror = () => {
      cleanup();
      resolve(null);
    };

    reader.onabort = () => {
      cleanup();
      resolve(null);
    };

    try {
      reader.readAsDataURL(file);
    } catch (error) {
      cleanup();

      console.error("Image file reading failed:", error);
      resolve(null);
    }
  });
};

// Load an image and retrieve its natural dimensions.
const loadImageDimensions = (src) => {
  return new Promise((resolve) => {
    const image = new Image();

    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
    };

    image.onload = () => {
      const width = image.naturalWidth;
      const height = image.naturalHeight;

      cleanup();

      if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0
      ) {
        resolve(null);
        return;
      }

      resolve({ width, height });
    };

    image.onerror = () => {
      cleanup();
      resolve(null);
    };

    try {
      image.src = src;
    } catch (error) {
      cleanup();

      console.error("Image decoding failed:", error);
      resolve(null);
    }
  });
};

// Import one image.
const createImageLayer = async (
  file,
  canvasWidth,
  canvasHeight
) => {
  try {
    const src = await readImageFile(file);

    if (!src) return null;

    const dimensions = await loadImageDimensions(src);

    if (!dimensions) return null;

    const { width: naturalWidth, height: naturalHeight } =
      dimensions;

    const scale = Math.min(
      (canvasWidth * 0.8) / naturalWidth,
      (canvasHeight * 0.8) / naturalHeight,
      1
    );

    const width = naturalWidth * scale;
    const height = naturalHeight * scale;

    return {
      id: createLayerId(),

      type: "image",
      name: file.name,
      src,

      visible: true,

      x: (canvasWidth - width) / 2,
      y: (canvasHeight - height) / 2,

      width,
      height,

      naturalWidth,
      naturalHeight,

      rotation: 0,
      opacity: 1,

      flipX: false,
      flipY: false,

      effects: [],
      adjustments: {}
    };
  } catch (error) {
    console.error("Image import failed:", error);
    return null;
  }
};

// Process files with limited concurrency.
const processImageFiles = async (
  files,
  canvasWidth,
  canvasHeight
) => {
  const results = new Array(files.length);

  let nextIndex = 0;

  const worker = async () => {
    while (true) {
      const index = nextIndex++;

      if (index >= files.length) return;

      results[index] = await createImageLayer(
        files[index],
        canvasWidth,
        canvasHeight
      );
    }
  };

  const workerCount = Math.min(
    MAX_CONCURRENT_IMPORTS,
    files.length
  );

  await Promise.all(
    Array.from(
      { length: workerCount },
      () => worker()
    )
  );

  return results;
};

export default function useEditorImageImport({
  canvasWidth,
  canvasHeight,
  setLayers,
  setSelectedLayer,
  setIsImagePanelOpen
}) {
  const handleImportFiles = useCallback(
    async (files) => {
      const selectedFiles = Array.from(files || []);

      if (selectedFiles.length === 0) return;

      const imageFiles = selectedFiles.filter(
        (file) =>
          file &&
          typeof file.type === "string" &&
          file.type.startsWith("image/") &&
          Number.isFinite(file.size) &&
          file.size > 0
      );

      if (imageFiles.length === 0) {
        alert("Please select valid image files.");
        return;
      }

      const validCanvasWidth = Number(canvasWidth);
      const validCanvasHeight = Number(canvasHeight);

      if (
        !Number.isFinite(validCanvasWidth) ||
        !Number.isFinite(validCanvasHeight) ||
        validCanvasWidth <= 0 ||
        validCanvasHeight <= 0
      ) {
        console.error("Invalid editor canvas dimensions.");
        return;
      }

      const newLayers = await processImageFiles(
        imageFiles,
        validCanvasWidth,
        validCanvasHeight
      );

      const validLayers = newLayers.filter(Boolean);

      const failedCount =
        selectedFiles.length - validLayers.length;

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

      if (failedCount > 0) {
        alert(
          `${validLayers.length} image(s) imported successfully. ` +
          `${failedCount} file(s) could not be imported.`
        );
      }
    },
    [
      canvasWidth,
      canvasHeight,
      setLayers,
      setSelectedLayer,
      setIsImagePanelOpen
    ]
  );

  return {
    handleImportFiles
  };
}
