
import '../styles/home.css';
import { useEffect, useState } from 'react';

import {
  deleteProject,
  getAllProjects
} from '../utils/projectStorage';

import {
  Home as HomeIcon,
  Plus,
  Images,
  Folder,
  Maximize,
  MoreVertical
} from 'lucide-react';

function Home({ onCreateProject, onViewAll, onOpenProject }) {
  const [projects, setProjects] = useState([]);
  const [activeMenu, setActiveMenu] = useState(null);
  // Load recent projects from localStorage
useEffect(() => {
  const loadRecentProjects = async () => {
    try {
      const allProjects = await getAllProjects();

      const sortedProjects = allProjects
        .sort((a, b) => {
          return (
            new Date(b.updatedAt || b.createdAt).getTime() -
            new Date(a.updatedAt || a.createdAt).getTime()
          );
        });

const recentProjects = sortedProjects
  .slice(0, 10)
  .map((project) => ({
    id: project.id,
    name: project.name,
    width: project.width,
    height: project.height,
    thumbnail: project.thumbnail || null,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
  }));

setProjects(recentProjects);

localStorage.setItem(
  'effectWingRecentProjects',
  JSON.stringify(recentProjects)
);

    } catch (error) {
      console.error(
        'Unable to load recent projects:',
        error
      );

      setProjects([]);
    }
  };

  loadRecentProjects();
}, []);

  // Open project when its card is clicked
 const handleProjectClick = (projectId) => {
  if (onOpenProject) {
    onOpenProject(projectId);
  } else {
    console.error("onOpenProject is missing!");
  }
};

// Delete a project
  const handleDeleteProject = async (event, project) => {
  event.stopPropagation();

  const confirmed = window.confirm(
    `Are you sure you want to delete "${project.name || 'Untitled Project'}"?`
  );

  if (!confirmed) return;

  try {
    await deleteProject(project.id);

    const updatedProjects = projects.filter(
      (item) => item.id !== project.id
    );

    setProjects(updatedProjects);

    localStorage.setItem(
      'effectWingRecentProjects',
      JSON.stringify(updatedProjects)
    );

    setActiveMenu(null);

  } catch (error) {
    console.error('Unable to delete project:', error);
    alert('Unable to delete project. Please try again.');
  }
};
  // Keyboard accessibility
  const handleProjectKeyDown = (event, projectId) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleProjectClick(projectId);
    }
  };

  return (
    <div className="home-page">

      {/* Header */}
      <header className="home-header">
        <h1>Latest projects</h1>

        <button
          className="view-all-btn"
          onClick={onViewAll}
        >
          View All
        </button>
      </header>

      {/* Create New Project */}
      <button
        className="create-project-btn"
        onClick={onCreateProject}
      >
        <span className="create-icon">
          <Plus size={28} />
        </span>

        <span>Create New Project</span>
      </button>

      {/* Recent Projects */}
      <section className="recent-projects">

        {projects.length > 0 ? (
          projects.map((project) => (
            <div
              className="project-card"
              key={project.id}
              role="button"
              tabIndex={0}
              aria-label={`Open ${project.name || 'Untitled Project'}`}
              onClick={() => handleProjectClick(project.id)}
              onKeyDown={(event) =>
                handleProjectKeyDown(event, project.id)
              }
            >

              <div className="project-thumbnail">
                {project.thumbnail ? (
                  <img
                    src={project.thumbnail}
                    alt={project.name}
                  />
                ) : (
                  <Images size={36} />
                )}
              </div>

              <div className="project-info">
                <h3>{project.name || 'Untitled Project'}</h3>

                <p>
                  <Maximize size={14} />
                  {project.width || 1080} × {project.height || 1920}
                </p>

                <p>
                  <Folder size={14} />
                  Project
                </p>
              </div>

              <div className="project-menu-wrapper">
            <button
              className="project-menu-btn"
              aria-label="Project options"
              onClick={(event) => {
                event.stopPropagation();

                setActiveMenu((current) =>
                  current === project.id ? null : project.id
                );
              }}
            >
              <MoreVertical size={20} />
            </button>

  {activeMenu === project.id && (
    <div
      className="project-dropdown"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        className="project-delete-btn"
        onClick={(event) =>
          handleDeleteProject(event, project)
        }
      >
        Delete project
      </button>
    </div>
  )}
</div>

            </div>
          ))
        ) : (
          <div className="empty-projects">
            <Images size={42} />
            <p>No recent projects yet</p>
            <span>Create your first project to get started.</span>
          </div>
        )}

      </section>

     {/* Bottom Navigation */}
<nav className="bottom-navigation">

  <button
    className="nav-item active"
    aria-label="Home"
  >
    <HomeIcon size={23} />
  </button>

  <button
    className="nav-create-btn"
    onClick={onCreateProject}
    aria-label="Create new project"
  >
    <Plus size={32} />
  </button>

</nav>
    </div>
  );
}

export default Home;
