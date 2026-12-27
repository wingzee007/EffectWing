
const DB_NAME = "EffectWingDB";
const DB_VERSION = 1;
const STORE_NAME = "projects";

let dbPromise = null;

// Open or create the database
const openDatabase = () => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id"
        });
      }
    };

    request.onsuccess = () => {
  const db = request.result;

  db.onclose = () => {
    dbPromise = null;
  };

  db.onerror = () => {
    console.error("IndexedDB connection error:", db.error);
  };

  resolve(db);
};

    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
};

// Save or update a project
export const saveProject = async (project) => {
  if (!project || typeof project.id !== "string" || !project.id.trim()) {
    throw new Error("Cannot save project: Invalid project ID.");
  }

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(STORE_NAME).put({
      ...project,
      updatedAt: new Date().toISOString()
    });

transaction.oncomplete = () => resolve(true);

transaction.onerror = () => {
  reject(
    transaction.error ||
    new Error("Failed to save project.")
  );
};

transaction.onabort = () => {
  reject(
    transaction.error ||
    new Error("Project save was aborted.")
  );
};
  });
};


// Retrieve one project
export const getProject = async (projectId) => {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      STORE_NAME,
      "readonly"
    );

    const request = transaction
      .objectStore(STORE_NAME)
      .get(projectId);

    request.onsuccess = () => {
      resolve(request.result || null);
    };

    request.onerror = () => {
      reject(
        request.error ||
        new Error("Failed to retrieve project.")
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ||
        new Error("Project retrieval was aborted.")
      );
    };
  });
};

// Retrieve all saved projects
// Retrieve all saved projects
export const getAllProjects = async () => {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      STORE_NAME,
      "readonly"
    );

    const request = transaction
      .objectStore(STORE_NAME)
      .getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
    };

    request.onerror = () => {
      reject(
        request.error ||
        new Error("Failed to retrieve projects.")
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ||
        new Error("Project retrieval was aborted.")
      );
    };
  });
};

// Delete a project
// Delete a project
export const deleteProject = async (projectId) => {
  if (
    typeof projectId !== "string" ||
    !projectId.trim()
  ) {
    throw new Error("Cannot delete project: Invalid project ID.");
  }

  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(
      STORE_NAME,
      "readwrite"
    );

    transaction.objectStore(STORE_NAME).delete(projectId);

    transaction.oncomplete = () => {
      resolve(true);
    };

    transaction.onerror = () => {
      reject(
        transaction.error ||
        new Error("Failed to delete project.")
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ||
        new Error("Project deletion was aborted.")
      );
    };
  });
};
