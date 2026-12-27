
import { useEffect, useState } from "react";

import LoadingScreen from "./components/common/LoadingScreen";
import Home from "./pages/Home";
import Editor from "./pages/Editor";
import CreateProject from "./components/project/CreateProject";

import {
  saveProject,
  getProject,
  getAllProjects
} from "./utils/projectStorage";

function App() {
  const [loading, setLoading] = useState(true);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [activeProject, setActiveProject] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  // Keep only lightweight project information in localStorage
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

    const existing = JSON.parse(
      localStorage.getItem("effectWingRecentProjects") || "[]"
    );

    const updated = [
      recent,
      ...existing.filter(item => item.id !== project.id)
    ].slice(0, 15);

    localStorage.setItem(
      "effectWingRecentProjects",
      JSON.stringify(updated)
    );
  };

  // Create a new project

const handleCreateProject = async (project) => {
  try {
    const existingProjects = await getAllProjects();

    const recentProjects = JSON.parse(
      localStorage.getItem("effectWingRecentProjects") || "[]"
    );

    const allProjects = [
      ...existingProjects,
      ...recentProjects
    ];

    let finalName = project.name?.trim();

    if (!finalName) {
      const usedNames = allProjects
        .map(item => item.name)
        .filter(Boolean);

      let number = 1;

      while (usedNames.includes(`Untitled Project ${number}`)) {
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
    console.error("Unable to create project:", error);
    alert("Unable to save project. Please try again.");
  }
};


  // Open a complete project from IndexedDB
  const handleOpenProject = async (projectId) => {
    try {
      const savedProject = await getProject(projectId);

      if (!savedProject) {
        alert("Project not found. It may have been deleted.");
        return;
      }

      setActiveProject(savedProject);
    } catch (error) {
      console.error("Unable to open project:", error);
      alert("Unable to open project. Please try again.");
    }
  };

  // Return to Home after saving in Editor
  const handleBack = () => {
    setActiveProject(null);
  };

  if (loading) {
    return <LoadingScreen />;
  }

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
            onCreateProject={() => setShowCreateProject(true)}
            onOpenProject={handleOpenProject}
            onViewAll={() => console.log("View All clicked")}
          />

          <CreateProject
            isOpen={showCreateProject}
            onClose={() => setShowCreateProject(false)}
            onCreateProject={handleCreateProject}
          />
        </>
      )}
    </div>
  );
}

export default App;
