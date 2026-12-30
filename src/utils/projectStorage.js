
const DB_NAME = "EffectWingDB";
const DB_VERSION = 2;

const STORE_NAME = "projects";
const METADATA_STORE_NAME = "projectMetadata";

let dbPromise = null;

// ========================================
// PROJECT METADATA
// ========================================

const createProjectMetadata = (project) => ({
  id: project.id,
  name: project.name || "Untitled Project",
  width: project.width || 1080,
  height: project.height || 1920,
  thumbnail: project.thumbnail || null,
  createdAt: project.createdAt || null,
  updatedAt: project.updatedAt || null
});

// ========================================
// DATABASE CONNECTION
// ========================================

const openDatabase = () => {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(
      DB_NAME,
      DB_VERSION
    );

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      const transaction = event.target.transaction;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id"
        });
      }

      let metadataStore;

      if (!db.objectStoreNames.contains(METADATA_STORE_NAME)) {
        metadataStore = db.createObjectStore(
          METADATA_STORE_NAME,
          {
            keyPath: "id"
          }
        );
      } else {
        metadataStore = transaction.objectStore(
          METADATA_STORE_NAME
        );
      }

      // Migrate existing project metadata.
      const projectStore = transaction.objectStore(
        STORE_NAME
      );

      const cursorRequest = projectStore.openCursor();

      cursorRequest.onsuccess = (cursorEvent) => {
        const cursor = cursorEvent.target.result;

        if (!cursor) {
          return;
        }

        const project = cursor.value;

        if (
          project &&
          typeof project.id === "string" &&
          project.id
        ) {
          metadataStore.put(
            createProjectMetadata(project)
          );
        }

        cursor.continue();
      };
    };

    request.onsuccess = () => {
      const db = request.result;

      db.onclose = () => {
        dbPromise = null;
      };

      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };

      db.onerror = () => {
        console.error(
          "IndexedDB connection error:",
          db.error
        );
      };

      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;

      reject(
        request.error ||
        new Error("Unable to open project database.")
      );
    };

    request.onblocked = () => {
      console.warn(
        "Database upgrade is blocked by another open connection."
      );
    };
  });

  return dbPromise;
};

// ========================================
// TRANSACTION HELPER
// ========================================

const runTransaction = async (
  storeNames,
  mode,
  operation,
  errorMessage
) => {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    let transaction;

    try {
      transaction = db.transaction(
        storeNames,
        mode
      );

      const result = operation(transaction);

      transaction.oncomplete = () => {
        resolve(result);
      };

      transaction.onerror = () => {
        reject(
          transaction.error ||
          new Error(errorMessage)
        );
      };

      transaction.onabort = () => {
        reject(
          transaction.error ||
          new Error(errorMessage)
        );
      };
    } catch (error) {
      reject(error);
    }
  });
};

// ========================================
// SAVE PROJECT
// ========================================

export const saveProject = async (project) => {
  if (
    !project ||
    typeof project.id !== "string" ||
    !project.id.trim()
  ) {
    throw new Error(
      "Cannot save project: Invalid project ID."
    );
  }

  const updatedProject = {
    ...project,
    updatedAt: new Date().toISOString()
  };

  const metadata = createProjectMetadata(
    updatedProject
  );

  await runTransaction(
    [STORE_NAME, METADATA_STORE_NAME],
    "readwrite",
    (transaction) => {
      transaction.objectStore(STORE_NAME).put(
        updatedProject
      );

      transaction.objectStore(
        METADATA_STORE_NAME
      ).put(metadata);

      return true;
    },
    "Failed to save project."
  );

  return true;
};

// ========================================
// GET ONE PROJECT
// ========================================

export const getProject = async (projectId) => {
  return runTransaction(
    STORE_NAME,
    "readonly",
    (transaction) => {
      const request = transaction
        .objectStore(STORE_NAME)
        .get(projectId);

      let result = null;

      request.onsuccess = () => {
        result = request.result || null;
      };

      return {
        get value() {
          return result;
        }
      };
    },
    "Failed to retrieve project."
  ).then((result) => result.value);
};

// ========================================
// GET ALL PROJECT METADATA
// ========================================

export const getAllProjectMetadata = async () => {
  return runTransaction(
    METADATA_STORE_NAME,
    "readonly",
    (transaction) => {
      const request = transaction
        .objectStore(METADATA_STORE_NAME)
        .getAll();

      let result = [];

      request.onsuccess = () => {
        result = request.result || [];
      };

      return {
        get value() {
          return result;
        }
      };
    },
    "Failed to retrieve project metadata."
  ).then((result) => result.value);
};

// ========================================
// GET ALL FULL PROJECTS
// Compatibility function
// ========================================

export const getAllProjects = async () => {
  return runTransaction(
    STORE_NAME,
    "readonly",
    (transaction) => {
      const request = transaction
        .objectStore(STORE_NAME)
        .getAll();

      let result = [];

      request.onsuccess = () => {
        result = request.result || [];
      };

      return {
        get value() {
          return result;
        }
      };
    },
    "Failed to retrieve projects."
  ).then((result) => result.value);
};

// ========================================
// DELETE PROJECT
// ========================================

export const deleteProject = async (projectId) => {
  if (
    typeof projectId !== "string" ||
    !projectId.trim()
  ) {
    throw new Error(
      "Cannot delete project: Invalid project ID."
    );
  }

  await runTransaction(
    [STORE_NAME, METADATA_STORE_NAME],
    "readwrite",
    (transaction) => {
      transaction.objectStore(STORE_NAME).delete(
        projectId
      );

      transaction.objectStore(
        METADATA_STORE_NAME
      ).delete(projectId);

      return true;
    },
    "Failed to delete project."
  );

  return true;
};
