
import { useState } from "react";

import Home from "./pages/Home";
import Editor from "./pages/Editor";
import CreateProject from "./components/project/CreateProject";

import {
  saveProject,
  getProject,
  getAllProjectMetadata
} from "./utils/projectStorage";

// ========================================
// SAFE LOCAL STORAGE
// ========================================

const getRecentProjects = () => {
  try {
    const stored = localStorage.getItem(
      "effectWingRecentProjects"
    );

    const parsed = stored ? JSON.parse(stored) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn(
      "Unable to read recent projects:",
      error
    );

    return [];
  }
};

// ========================================
// MAIN APP
// ========================================

function App() {
  const [showCreateProject, setShowCreateProject] =
    useState(false);

  const [activeProject, setActiveProject] =
    useState(null);

  // ========================================
  // UPDATE RECENT PROJECTS
  // ========================================

  const updateRecentProjects = (project) => {
    const recent = {
      id: project.id,
      name: project.name,
      width: project.width,
      height: project.height,
      thumbnail: project.thumbnail || null,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt
    };

    const existing = getRecentProjects();

    const updated = [
      recent,
      ...existing.filter(
        (item) => item.id !== project.id
      )
    ].slice(0, 15);

    try {
      localStorage.setItem(
        "effectWingRecentProjects",
        JSON.stringify(updated)
      );
    } catch (error) {
      console.warn(
        "Unable to update recent projects:",
        error
      );
    }
  };

  // ========================================
  // CREATE PROJECT
  // ========================================

  const handleCreateProject = async (project) => {
    try {
      // Load lightweight metadata only.
      const existingProjects =
        await getAllProjectMetadata();

      const recentProjects = getRecentProjects();

      const usedNames = new Set([
        ...existingProjects,
        ...recentProjects
      ]
        .map((item) => item.name?.trim())
        .filter(Boolean));

      let finalName = project.name?.trim();

      if (!finalName) {
        let number = 1;

        while (
          usedNames.has(
            `Untitled Project ${number}`
          )
        ) {
          number++;
        }

        finalName = `Untitled Project ${number}`;
      }

      const newProject = {
        ...project,
        name: finalName,
        layers: [],
        selectedLayer: null,
        version: 1
      };

      await saveProject(newProject);

      updateRecentProjects(newProject);

      setShowCreateProject(false);
      setActiveProject(newProject);

    } catch (error) {
      console.error(
        "Unable to create project:",
        error
      );

      alert(
        "Unable to save project. Please try again."
      );
    }
  };

  // ========================================
  // OPEN PROJECT
  // ========================================

  const handleOpenProject = async (projectId) => {
    try {
      const savedProject = await getProject(projectId);

      if (!savedProject) {
        alert(
          "Project not found. It may have been deleted."
        );

        return;
      }

      setActiveProject(savedProject);

    } catch (error) {
      console.error(
        "Unable to open project:",
        error
      );

      alert(
        "Unable to open project. Please try again."
      );
    }
  };

  // ========================================
  // RETURN TO HOME
  // ========================================

  const handleBack = () => {
    setActiveProject(null);
  };

  // ========================================
  // MAIN APPLICATION
  // ========================================

  return (
    <div className="app">
      {activeProject ? (
        <Editor
          key={activeProject.id}
          project={activeProject}
          onBack={handleBack}
        />
      ) : (
        <>
          <Home
            onCreateProject={() =>
              setShowCreateProject(true)
            }
            onOpenProject={handleOpenProject}
            onViewAll={() =>
              console.log("View All clicked")
            }
          />

          <CreateProject
            isOpen={showCreateProject}
            onClose={() =>
              setShowCreateProject(false)
            }
            onCreateProject={handleCreateProject}
          />
        </>
      )}
    </div>
  );
}

export default App;
