import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { teamService } from '../../services/teamService';
import { useAuth } from '../../context/AuthContext';
import ReactMarkdown from 'react-markdown';

export default function StudentProjectCard({ project, userTeamId, onTeamCreated }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userTeamId) {
      fetchTeams();
    }
  }, [project.id, userTeamId]);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      const data = await teamService.getTeamsForProject(project.id);
      setTeams(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTeam = async () => {
    if (project.status === 'CLOSED') {
      setError('Project is closed. Cannot create teams.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const newTeam = await teamService.createTeam(project.id, `${user.email.split('@')[0]}'s Team`, user.id);
      onTeamCreated(); // Trigger parent refresh
      if (project?.id && newTeam?.id) {
        navigate(`/projects/${project.id}/teams/${newTeam.id}`);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleJoinTeam = async (teamId) => {
    if (project.status === 'CLOSED') {
      setError('Project is closed. Cannot join teams.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await teamService.joinTeam(teamId, user.id);
      onTeamCreated(); // Trigger parent refresh
      if (project?.id && teamId) {
        navigate(`/projects/${project.id}/teams/${teamId}`);
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const isOverdue = project.due_date && new Date(project.due_date) < new Date();

  return (
    <div className="p-6 bg-surface-container-lowest border border-outline-variant/10 rounded-xl flex flex-col gap-6 shadow-sm">
      <div className="flex flex-col md:flex-row justify-between items-start gap-6">
        <div className="flex-1">
          <h3 className="font-bold text-xl text-primary mb-2 flex items-center gap-2">
            {project.title}
            {project.status === 'CLOSED' && (
              <span className="text-[10px] bg-error-container text-error px-2 py-0.5 rounded font-black tracking-widest uppercase">Closed</span>
            )}
            {project.status === 'REVIEWING' && (
              <span className="text-[10px] bg-tertiary-container text-tertiary px-2 py-0.5 rounded font-black tracking-widest uppercase">Under Review</span>
            )}
          </h3>
          
          {project.description && (
            <div className="text-sm text-on-surface/80 prose prose-sm max-w-none mb-4 line-clamp-3">
              <ReactMarkdown>{project.description}</ReactMarkdown>
            </div>
          )}

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-outline-variant">
            <p className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">calendar_today</span> Created: {new Date(project.created_at).toLocaleDateString()}</p>
            {project.due_date && (
              <p className={`flex items-center gap-1 ${isOverdue ? 'text-error animate-pulse' : 'text-tertiary'}`}>
                <span className="material-symbols-outlined text-[14px]">schedule</span>
                Due: {new Date(project.due_date).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
        
        <div className="shrink-0 flex gap-3 w-full md:w-auto">
          {userTeamId ? (
            <button 
              onClick={() => {
                if (project?.id && userTeamId) {
                  navigate(`/projects/${project.id}/teams/${userTeamId}`);
                }
              }}
              className="w-full md:w-auto py-2.5 px-6 bg-primary text-on-primary rounded-lg hover:bg-primary-fixed-dim font-bold transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              Open Workspace
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
          ) : (
            <button 
              onClick={handleCreateTeam}
              disabled={loading || project.status === 'CLOSED' || project.status === 'REVIEWING'}
              className="w-full md:w-auto py-2.5 px-6 bg-surface-container-highest text-primary rounded-lg hover:bg-primary-container/20 font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="material-symbols-outlined animate-spin text-[18px]">refresh</span>
              ) : (
                <span className="material-symbols-outlined text-[18px]">group_add</span>
              )}
              Create New Team
            </button>
          )}
        </div>
      </div>

      {error && <div className="text-error bg-error-container p-2 rounded text-sm">{error}</div>}

      {/* Team Browser Section - Only show if student is not in a team */}
      {!userTeamId && (
        <div className="mt-4 border-t border-outline-variant/10 pt-4">
          <h4 className="text-sm font-bold uppercase tracking-widest text-outline-variant mb-4">Available Teams</h4>
          
          {teams.length === 0 ? (
            <p className="text-sm text-outline-variant italic">No teams created yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map(team => {
                const isFull = team.status === 'FULL' || team.memberCount >= team.max_size;
                const isLocked = team.status === 'LOCKED' || project.status === 'CLOSED' || project.status === 'REVIEWING';
                
                let badgeClass = "bg-primary-container/10 text-primary border-primary/20";
                let btnText = "Join Team";
                let btnDisabled = false;

                if (isLocked) {
                  badgeClass = "bg-error-container/20 text-error border-error/20";
                  btnText = "Locked";
                  btnDisabled = true;
                } else if (isFull) {
                  badgeClass = "bg-surface-variant text-outline-variant border-outline-variant/20";
                  btnText = "Team Full";
                  btnDisabled = true;
                } else if (team.status === 'SUBMITTED') {
                  badgeClass = "bg-tertiary-container/20 text-tertiary border-tertiary/20";
                }

                return (
                  <div key={team.id} className="p-4 bg-surface-container border border-outline-variant/10 rounded-lg flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <h5 className="font-bold text-on-surface truncate pr-2">{team.name}</h5>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${badgeClass}`}>
                          {team.status}
                        </span>
                      </div>
                      <div className="text-xs text-outline-variant mb-4">
                        <p>Members: {team.memberCount} / {team.max_size}</p>
                        <p>Vacancies: {team.max_size - team.memberCount}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => handleJoinTeam(team.id)}
                      disabled={loading || btnDisabled}
                      className="w-full py-2 bg-surface-container-highest text-on-surface rounded hover:bg-surface-bright text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      {btnText}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
