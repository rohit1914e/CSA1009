import React, { useState, useEffect } from 'react';
import { teamService } from '../../services/teamService';
import { useToast } from '../../context/ToastContext';
import ConfirmDeleteModal from '../common/ConfirmDeleteModal';
import { Avatar } from '../common/UI';

export default function FacultyTeamPanel({ courseId, projects = [] }) {
  const { addToast } = useToast();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Inline edit state
  const [editingTeamId, setEditingTeamId] = useState(null);
  const [editName, setEditName] = useState('');

  // Delete state
  const [teamToDelete, setTeamToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Move state
  const [movingTeamId, setMovingTeamId] = useState(null);

  useEffect(() => {
    fetchTeams();
  }, [courseId]);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      const data = await teamService.getTeamsWithStatsForCourse(courseId);
      setTeams(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRename = async (teamId) => {
    if (!editName.trim()) return;
    try {
      await teamService.renameTeam(teamId, editName.trim());
      addToast('Team renamed successfully', 'success');
      setEditingTeamId(null);
      fetchTeams();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!teamToDelete) return;
    setDeleteLoading(true);
    try {
      await teamService.deleteTeam(teamToDelete.id);
      addToast('Team deleted permanently', 'success');
      setTeamToDelete(null);
      fetchTeams();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleToggleLock = async (team) => {
    try {
      const newStatus = team.status === 'LOCKED' ? 'OPEN' : 'LOCKED';
      await teamService.updateTeamStatus(team.id, newStatus);
      addToast(`Team ${newStatus === 'LOCKED' ? 'locked' : 'unlocked'}`, 'success');
      fetchTeams();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleMoveTeam = async (teamId, newProjectId) => {
    try {
      await teamService.moveTeamToProject(teamId, newProjectId);
      addToast('Team moved to new project', 'success');
      setMovingTeamId(null);
      fetchTeams();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const getStatusBadge = (status) => {
    const styles = {
      OPEN: 'bg-primary/10 text-primary border-primary/20',
      FULL: 'bg-surface-variant text-outline-variant border-outline-variant/20',
      LOCKED: 'bg-error-container/20 text-error border-error/20',
    };
    return styles[status] || styles.OPEN;
  };

  if (loading) {
    return (
      <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mt-8">
        <div className="flex items-center gap-3 mb-4">
          <span className="material-symbols-outlined text-primary animate-spin">progress_activity</span>
          <span className="font-bold text-on-surface">Loading team data...</span>
        </div>
      </div>
    );
  }

  if (teams.length === 0) return null;

  return (
    <>
      <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mt-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-on-surface flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">admin_panel_settings</span>
            Team Management
            <span className="text-xs bg-surface-container-highest text-outline-variant px-2.5 py-1 rounded-full font-bold ml-1">
              {teams.length} team{teams.length !== 1 ? 's' : ''}
            </span>
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-outline-variant/20">
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant">Team</th>
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant">Leader</th>
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant text-center">Members</th>
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant text-center">Uploads</th>
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant">Project</th>
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant text-center">Status</th>
                <th className="py-3 px-4 text-xs font-bold uppercase tracking-widest text-outline-variant text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {teams.map(team => (
                <tr key={team.id} className="border-b border-outline-variant/5 hover:bg-surface-container/50 transition-colors group">
                  {/* Team Name */}
                  <td className="py-3 px-4">
                    {editingTeamId === team.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleRename(team.id)}
                          className="bg-surface-container-lowest border border-primary/30 rounded px-2 py-1 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary w-32"
                          autoFocus
                        />
                        <button onClick={() => handleRename(team.id)} className="text-primary hover:text-on-surface">
                          <span className="material-symbols-outlined text-[16px]">check</span>
                        </button>
                        <button onClick={() => setEditingTeamId(null)} className="text-outline-variant hover:text-error">
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                      </div>
                    ) : (
                      <span className="font-bold text-sm text-on-surface">{team.name}</span>
                    )}
                  </td>

                  {/* Leader */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Avatar name={team.leaderName || 'U'} size="sm" />
                      <span className="text-xs text-secondary truncate max-w-[100px]">{team.leaderName?.split('@')[0] || '—'}</span>
                    </div>
                  </td>

                  {/* Members */}
                  <td className="py-3 px-4 text-center">
                    <span className="font-bold text-sm text-on-surface">{team.memberCount}</span>
                    <span className="text-outline-variant text-xs">/{team.max_size || 4}</span>
                  </td>

                  {/* Uploads */}
                  <td className="py-3 px-4 text-center">
                    <span className={`font-bold text-sm ${team.uploadCount > 0 ? 'text-primary' : 'text-outline-variant'}`}>
                      {team.uploadCount || 0}
                    </span>
                  </td>

                  {/* Project */}
                  <td className="py-3 px-4">
                    {movingTeamId === team.id ? (
                      <div className="flex items-center gap-2">
                        <select 
                          onChange={(e) => { if (e.target.value) handleMoveTeam(team.id, e.target.value); }}
                          className="bg-surface-container-lowest border border-primary/30 rounded px-2 py-1 text-xs text-on-surface focus:outline-none w-32"
                          defaultValue=""
                        >
                          <option value="" disabled>Select project</option>
                          <option value="__none__">Unattach (course only)</option>
                          {projects.map(p => (
                            <option key={p.id} value={p.id}>{p.title}</option>
                          ))}
                        </select>
                        <button onClick={() => setMovingTeamId(null)} className="text-outline-variant hover:text-error">
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-outline-variant italic truncate max-w-[120px] block">
                        {team.projectTitle || 'No project'}
                      </span>
                    )}
                  </td>

                  {/* Status */}
                  <td className="py-3 px-4 text-center">
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${getStatusBadge(team.status)}`}>
                      {team.status}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => { setEditingTeamId(team.id); setEditName(team.name); }}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-surface-container-highest text-secondary hover:text-primary transition-colors"
                        title="Rename"
                      >
                        <span className="material-symbols-outlined text-[16px]">edit</span>
                      </button>
                      <button 
                        onClick={() => handleToggleLock(team)}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-surface-container-highest text-secondary hover:text-tertiary transition-colors"
                        title={team.status === 'LOCKED' ? 'Unlock' : 'Lock'}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {team.status === 'LOCKED' ? 'lock_open' : 'lock'}
                        </span>
                      </button>
                      <button 
                        onClick={() => setMovingTeamId(team.id)}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-surface-container-highest text-secondary hover:text-primary transition-colors"
                        title="Move to project"
                      >
                        <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                      </button>
                      <button 
                        onClick={() => setTeamToDelete(team)}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-error/10 text-secondary hover:text-error transition-colors"
                        title="Delete"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Team Modal */}
      {teamToDelete && (
        <ConfirmDeleteModal
          title={`Delete "${teamToDelete.name}"?`}
          description="This will permanently remove the team and all associated data."
          warnings={[
            'All team members will be removed',
            'All submissions and file versions will be deleted',
            'All activity history will be lost',
            'This action cannot be undone'
          ]}
          onConfirm={handleDelete}
          onCancel={() => setTeamToDelete(null)}
          loading={deleteLoading}
        />
      )}
    </>
  );
}
