
export default function useEditorImageImport({
  canvasWidth,
  canvasHeight,
  setLayers,
  setSelectedLayer,
  setIsImagePanelOpen
}) {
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

  return {
    handleImportFiles
  };
}
