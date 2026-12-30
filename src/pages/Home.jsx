
import '../styles/home.css';
import { useEffect, useState } from 'react';

import {
  deleteProject,
  getAllProjectMetadata
} from '../utils/projectStorage';

import {
  Home as HomeIcon,
  Plus,
  Images,
  Folder,
  Maximize,
  MoreVertical
} from 'lucide-react';

const RECENT_PROJECT_LIMIT = 10;
const RECENT_STORAGE_KEY = 'effectWingRecentProjects';

function getProjectTimestamp(project) {
  const value = project.updatedAt || project.createdAt;

  if (!value) return 0;

  const timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp) ? timestamp : 0;
}

function Home({ onCreateProject, onViewAll, onOpenProject }) {
  const [projects, setProjects] = useState([]);
  const [activeMenu, setActiveMenu] = useState(null);
  const [deletingProjectId, setDeletingProjectId] = useState(null);

  // ========================================
  // SAVE RECENT PROJECT METADATA
  // ========================================

  const updateRecentStorage = (recentProjects) => {
    try {
      localStorage.setItem(
        RECENT_STORAGE_KEY,
        JSON.stringify(recentProjects)
      );
    } catch (error) {
      console.warn('Unable to update recent projects:', error);
    }
  };

  // ========================================
  // LOAD RECENT PROJECTS
  // ========================================

  useEffect(() => {
    let cancelled = false;

    const loadRecentProjects = async () => {
      try {
        const metadata = await getAllProjectMetadata();

        if (cancelled) return;

        const recentProjects = (Array.isArray(metadata) ? metadata : [])
          .slice()
          .sort(
            (a, b) =>
              getProjectTimestamp(b) - getProjectTimestamp(a)
          )
          .slice(0, RECENT_PROJECT_LIMIT)
          .map((project) => ({
            id: project.id,
            name: project.name || 'Untitled Project',
            width: project.width || 1080,
            height: project.height || 1920,
            thumbnail: project.thumbnail || null,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt
          }));

        setProjects(recentProjects);
        updateRecentStorage(recentProjects);

      } catch (error) {
        console.error('Unable to load recent projects:', error);

        if (!cancelled) {
          setProjects([]);
        }
      }
    };

    loadRecentProjects();

    return () => {
      cancelled = true;
    };
  }, []);

  // ========================================
  // OPEN PROJECT
  // ========================================

  const handleProjectClick = (projectId) => {
    if (deletingProjectId) return;

    if (typeof onOpenProject === 'function') {
      onOpenProject(projectId);
    } else {
      console.error('onOpenProject is missing!');
    }
  };

  // ========================================
  // DELETE PROJECT
  // ========================================

  const handleDeleteProject = async (event, project) => {
    event.stopPropagation();

    if (deletingProjectId) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name || 'Untitled Project'}"?`
    );

    if (!confirmed) {
      setActiveMenu(null);
      return;
    }

    setDeletingProjectId(project.id);

    try {
      await deleteProject(project.id);

      setProjects((currentProjects) => {
        const updatedProjects = currentProjects.filter(
          (item) => item.id !== project.id
        );

        updateRecentStorage(updatedProjects);

        return updatedProjects;
      });

      setActiveMenu(null);

    } catch (error) {
      console.error('Unable to delete project:', error);

      window.alert(
        'Unable to delete project. Please try again.'
      );

    } finally {
      setDeletingProjectId(null);
    }
  };

  // ========================================
  // KEYBOARD ACCESSIBILITY
  // ========================================

  const handleProjectKeyDown = (event, projectId) => {
    // Ignore keyboard events originating from nested buttons.
    if (event.target !== event.currentTarget) return;

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleProjectClick(projectId);
    }
  };

  // ========================================
  // RENDER
  // ========================================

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
          projects.map((project) => {
            const isDeleting = deletingProjectId === project.id;

            return (
              <div
                className="project-card"
                key={project.id}
                role="button"
                tabIndex={isDeleting ? -1 : 0}
                aria-disabled={isDeleting}
                aria-label={`Open ${project.name}`}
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
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  ) : (
                    <Images size={36} />
                  )}
                </div>

                <div className="project-info">
                  <h3>{project.name}</h3>

                  <p>
                    <Maximize size={14} />
                    {project.width} × {project.height}
                  </p>

                  <p>
                    <Folder size={14} />
                    Project
                  </p>
                </div>

                <div className="project-menu-wrapper">
                  <button
                    className="project-menu-btn"
                    aria-label={`Options for ${project.name}`}
                    aria-expanded={activeMenu === project.id}
                    aria-haspopup="true"
                    disabled={isDeleting}
                    onClick={(event) => {
                      event.stopPropagation();

                      setActiveMenu((current) =>
                        current === project.id
                          ? null
                          : project.id
                      );
                    }}
                  >
                    <MoreVertical size={20} />
                  </button>

                  {activeMenu === project.id && (
                    <div
                      className="project-dropdown"
                      onClick={(event) =>
                        event.stopPropagation()
                      }
                    >
                      <button
                        className="project-delete-btn"
                        disabled={isDeleting}
                        onClick={(event) =>
                          handleDeleteProject(event, project)
                        }
                      >
                        {isDeleting ? 'Deleting...' : 'Delete project'}
                      </button>
                    </div>
                  )}
                </div>

              </div>
            );
          })
        ) : (
          <div className="empty-projects">
            <Images size={42} />

            <p>No recent projects yet</p>

            <span>
              Create your first project to get started.
            </span>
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
