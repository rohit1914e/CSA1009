import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/projectService';
import { teamService } from '../services/teamService';
import { supabase } from '../utils/supabase';
import FacultyProjectCard from '../components/project/FacultyProjectCard';
import StudentProjectCard from '../components/project/StudentProjectCard';
import { useToast } from '../context/ToastContext';
import CourseTeamHub from '../components/project/CourseTeamHub';
import AttachTeamsModal from '../components/faculty/AttachTeamsModal';
import FacultyTeamPanel from '../components/faculty/FacultyTeamPanel';

export default function ProjectPage() {
  const { user, role } = useAuth();
  const { courseId } = useParams();
  const { addToast } = useToast();
  
  const [course, setCourse] = useState(null);
  const [projects, setProjects] = useState([]);
  const [userTeams, setUserTeams] = useState({}); // projectId -> teamId
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Empty state enhancements
  const [isCreateExpanded, setIsCreateExpanded] = useState(false);
  const createFormRef = useRef(null);

  // Attach teams modal
  const [showAttachModal, setShowAttachModal] = useState(false);
  const [newProjectId, setNewProjectId] = useState(null);

  useEffect(() => {
    fetchData();
  }, [courseId, user]);

  const fetchData = async () => {
    try {
      // Fetch course details
      const { data: cData } = await supabase.from('courses').select('*').eq('id', courseId).single();
      if (cData) setCourse(cData);

      // Fetch projects
      const pData = await projectService.getProjectsForCourse(courseId);
      setProjects(pData || []);

      // If student, check which projects they have a team for
      if (role === 'student' && pData && pData.length > 0) {
        const { data: teamsData } = await supabase
          .from('team_members')
          .select('team_id, teams(project_id)')
          .eq('user_id', user.id);
          
        const teamsMap = {};
        teamsData?.forEach(row => {
          if (row.teams && row.teams.project_id) {
            teamsMap[row.teams.project_id] = row.team_id;
          }
        });
        setUserTeams(teamsMap);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load projects.');
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectTitle.trim() || role !== 'faculty') return;
    setLoading(true);
    try {
      const newProject = await projectService.createProject(courseId, newProjectTitle);
      setNewProjectTitle('');
      setIsCreateExpanded(false);
      addToast('Project created successfully!', 'success');
      
      // Check for existing course teams and show attach modal
      setNewProjectId(newProject.id);
      setShowAttachModal(true);
      fetchData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAttachComplete = (count) => {
    setShowAttachModal(false);
    setNewProjectId(null);
    if (count > 0) {
      addToast(`${count} team${count !== 1 ? 's' : ''} attached to project!`, 'success');
    }
    fetchData();
  };

  const handleTemplateClick = (title) => {
    setNewProjectTitle(title);
    setIsCreateExpanded(true);
    setTimeout(() => {
      createFormRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const templates = [
    { title: 'Capstone Project', icon: 'workspace_premium' },
    { title: 'Assignment Submission', icon: 'assignment' },
    { title: 'Research Collaboration', icon: 'science' },
    { title: 'Lab Evaluation', icon: 'biotech' }
  ];

  return (
    <div className="min-h-screen bg-background text-on-surface p-8">
      <div className="mb-8 border-b border-outline-variant/20 pb-6 flex justify-between items-end">
        <div>
          <Link 
            to={role === 'faculty' ? '/faculty-dashboard' : '/student-dashboard'} 
            className="text-secondary hover:text-primary mb-4 inline-flex items-center gap-2 font-semibold transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            Back to Dashboard
          </Link>
          {(() => {
            const title = course?.title || 'Loading...';
            const dashIdx = title.indexOf('-');
            if (dashIdx > 0) {
              const code = title.substring(0, dashIdx).trim();
              const name = title.substring(dashIdx + 1).trim().replace(/_/g, ' ');
              return (
                <>
                  <p className="text-sm font-bold uppercase tracking-widest text-outline-variant mb-1">{code}</p>
                  <h1 className="text-3xl font-black text-on-surface tracking-tight capitalize">{name.toLowerCase()}</h1>
                </>
              );
            }
            return <h1 className="text-3xl font-black text-primary uppercase tracking-tight">{title}</h1>;
          })()}
        </div>
        {role === 'faculty' && projects.length > 0 && !isCreateExpanded && (
          <button 
            onClick={() => setIsCreateExpanded(true)}
            className="bg-primary text-on-primary hover:bg-primary-fixed-dim px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-md"
          >
            <span className="material-symbols-outlined text-sm">add</span>
            New Project
          </button>
        )}
      </div>
      
      {error && <div className="mb-6 text-error bg-error-container p-3 rounded-lg text-sm">{error}</div>}

      {role === 'faculty' && (projects.length > 0 || isCreateExpanded) && isCreateExpanded && (
        <div ref={createFormRef} className="glass-card p-6 rounded-xl border border-primary/40 mb-8 max-w-md shadow-lg shadow-primary/5 animate-slide-up">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">add_task</span>
              Create New Project
            </h2>
            <button onClick={() => setIsCreateExpanded(false)} className="text-outline-variant hover:text-error transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          <form onSubmit={handleCreateProject} className="space-y-4">
            <input 
              type="text" 
              value={newProjectTitle}
              onChange={(e) => setNewProjectTitle(e.target.value)}
              placeholder="e.g. Milestone 1 - Architecture" 
              className="w-full bg-surface-container-lowest/50 border border-outline-variant/20 rounded-lg py-3 px-4 focus:border-primary outline-none focus:ring-1 focus:ring-primary text-on-surface font-semibold"
              autoFocus
            />
            <button 
              disabled={loading} 
              type="submit" 
              className="w-full py-3 bg-primary text-on-primary font-bold rounded-lg hover:bg-primary-fixed-dim transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                  Creating...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]">publish</span>
                  Publish Project
                </>
              )}
            </button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6">
        {projects
          .filter(p => p.status !== 'ARCHIVED' && (role === 'faculty' || p.status !== 'DRAFT'))
          .map(proj => {
          if (role === 'faculty') {
            return <FacultyProjectCard key={proj.id} project={proj} onStatusChange={fetchData} onDelete={fetchData} />;
          } else {
            return (
              <StudentProjectCard 
                key={proj.id} 
                project={proj} 
                userTeamId={userTeams[proj.id]} 
                onTeamCreated={fetchData} 
              />
            );
          }
        })}

        {role === 'faculty' && projects.some(p => p.status === 'ARCHIVED') && (
          <div className="mt-8 pt-8 border-t border-outline-variant/20">
            <h3 className="text-xl font-bold text-outline-variant mb-6 flex items-center gap-2">
              <span className="material-symbols-outlined">archive</span>
              Archived Projects
            </h3>
            <div className="grid grid-cols-1 gap-6 opacity-75">
              {projects.filter(p => p.status === 'ARCHIVED').map(proj => (
                <FacultyProjectCard key={proj.id} project={proj} onStatusChange={fetchData} onDelete={fetchData} />
              ))}
            </div>
          </div>
        )}
        
        {projects.length === 0 && (
          role === 'faculty' ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 bg-surface-container-lowest border-2 border-dashed border-primary/20 rounded-2xl">
              <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6 shadow-inner">
                <span className="material-symbols-outlined text-5xl">rocket_launch</span>
              </div>
              <h2 className="text-2xl font-black text-on-surface mb-2 tracking-tight">Let's Get Started</h2>
              <p className="text-outline-variant text-center max-w-md mb-8">
                Your course is ready, but it doesn't have any projects yet. Create an assignment or project milestone to allow students to form teams and submit their work.
              </p>
              
              {!isCreateExpanded && (
                <button 
                  onClick={() => setIsCreateExpanded(true)}
                  className="bg-primary text-on-primary hover:bg-primary-fixed-dim px-8 py-3.5 rounded-full font-black text-lg flex items-center gap-2 transition-all hover:scale-105 shadow-lg shadow-primary/30 mb-12"
                >
                  <span className="material-symbols-outlined">add</span>
                  Create First Project
                </button>
              )}
              
              <div className="w-full max-w-4xl">
                <p className="text-sm font-bold uppercase tracking-widest text-outline-variant mb-4 text-center">Quick Templates</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {templates.map(tpl => (
                    <button 
                      key={tpl.title}
                      onClick={() => handleTemplateClick(tpl.title)}
                      className="flex flex-col items-center justify-center gap-3 p-6 glass-card rounded-xl border border-outline-variant/10 hover:border-primary/50 hover:bg-primary/5 transition-all hover:-translate-y-1 group text-center"
                    >
                      <span className="material-symbols-outlined text-3xl text-secondary group-hover:text-primary transition-colors">{tpl.icon}</span>
                      <span className="font-semibold text-sm text-on-surface group-hover:text-primary transition-colors">{tpl.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <CourseTeamHub courseId={courseId} />
          )
        )}
      </div>

      {/* Faculty Team Management Panel */}
      {role === 'faculty' && (
        <FacultyTeamPanel courseId={courseId} projects={projects} />
      )}

      {/* Attach Teams Modal */}
      {showAttachModal && newProjectId && (
        <AttachTeamsModal
          courseId={courseId}
          projectId={newProjectId}
          onClose={() => { setShowAttachModal(false); setNewProjectId(null); }}
          onAttached={handleAttachComplete}
        />
      )}
    </div>
  );
}
