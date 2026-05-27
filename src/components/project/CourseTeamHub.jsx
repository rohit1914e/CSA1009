import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { teamService } from '../../services/teamService';
import { useToast } from '../../context/ToastContext';

export default function CourseTeamHub({ courseId }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [teams, setTeams] = useState([]);
  const [userTeam, setUserTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Create team modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');

  // View mode
  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'info'

  useEffect(() => {
    fetchTeams();
  }, [courseId, user]);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      const [courseTeams, existingTeam] = await Promise.all([
        teamService.getTeamsForCourse(courseId),
        teamService.getUserCourseTeam(courseId, user.id)
      ]);
      setTeams(courseTeams);
      setUserTeam(existingTeam);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setActionLoading(true);
    try {
      const newTeam = await teamService.createCourseTeam(courseId, teamName.trim(), teamDesc.trim(), user.id);
      addToast('Team created successfully!', 'success');
      setShowCreateModal(false);
      setTeamName('');
      setTeamDesc('');
      if (courseId && newTeam?.id) {
        navigate(`/courses/${courseId}/teams/${newTeam.id}`);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleJoinTeam = async (teamId) => {
    setActionLoading(true);
    try {
      await teamService.joinTeam(teamId, user.id);
      addToast('Successfully joined team!', 'success');
      if (courseId && teamId) {
        navigate(`/courses/${courseId}/teams/${teamId}`);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenWorkspace = () => {
    if (userTeam && courseId && userTeam.id) {
      navigate(`/courses/${courseId}/teams/${userTeam.id}`);
    }
  };

  return (
    <div className="space-y-8 animate-slide-up">
      
      {/* Improved Empty State Banner */}
      <div className="relative overflow-hidden bg-surface-container-lowest border border-outline-variant/10 rounded-2xl p-8 md:p-12">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-tertiary/5 rounded-full blur-[60px] translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center gap-8">
          <div className="w-20 h-20 bg-primary/10 text-primary rounded-2xl flex items-center justify-center shrink-0 shadow-inner">
            <span className="material-symbols-outlined text-4xl">rocket_launch</span>
          </div>
          
          <div className="flex-1">
            <h2 className="text-2xl font-black text-on-surface mb-2 tracking-tight">No Projects Published Yet</h2>
            <p className="text-secondary mb-6 max-w-lg">
              Your instructor hasn't released assignments yet. Meanwhile, you can prepare your collaboration workspace.
            </p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
              {[
                { text: 'Create a collaboration team', icon: 'group_add' },
                { text: 'Join an existing team', icon: 'groups' },
                { text: 'Prepare your workspace', icon: 'space_dashboard' },
                { text: 'Invite teammates', icon: 'person_add' }
              ].map(item => (
                <div key={item.text} className="flex items-center gap-2 text-sm text-on-surface/80">
                  <span className="material-symbols-outlined text-primary text-[16px]">check_circle</span>
                  {item.text}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              {userTeam ? (
                <button 
                  onClick={handleOpenWorkspace}
                  className="py-3 px-6 bg-primary text-on-primary rounded-xl hover:bg-primary-fixed-dim font-bold transition-all hover:scale-[1.02] shadow-lg shadow-primary/20 flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                  Open Your Workspace
                </button>
              ) : (
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="py-3 px-6 bg-primary text-on-primary rounded-xl hover:bg-primary-fixed-dim font-bold transition-all hover:scale-[1.02] shadow-lg shadow-primary/20 flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  Create Team
                </button>
              )}
              <button 
                onClick={() => setActiveTab('browse')}
                className="py-3 px-6 bg-surface-container-highest text-on-surface rounded-xl hover:bg-surface-bright font-bold transition-colors flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">search</span>
                Browse Teams
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Your Current Team Card (if user is already in a team) */}
      {userTeam && (
        <div className="glass-card p-6 rounded-xl border border-primary/30 shadow-lg shadow-primary/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-primary/20 text-primary rounded-xl flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl">groups</span>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-outline-variant mb-0.5">Your Team</p>
                <h3 className="text-xl font-black text-on-surface">{userTeam.name}</h3>
              </div>
            </div>
            <button 
              onClick={handleOpenWorkspace}
              className="py-2.5 px-5 bg-primary text-on-primary rounded-lg hover:bg-primary-fixed-dim font-bold transition-colors flex items-center gap-2"
            >
              Open Workspace
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
          </div>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 bg-surface-container-lowest rounded-xl p-1 border border-outline-variant/10 w-fit">
        <button 
          onClick={() => setActiveTab('browse')}
          className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-colors ${activeTab === 'browse' ? 'bg-surface-container-highest text-primary shadow-sm' : 'text-secondary hover:text-on-surface'}`}
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]">groups</span>
            Available Teams
          </span>
        </button>
        <button 
          onClick={() => setActiveTab('info')}
          className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-colors ${activeTab === 'info' ? 'bg-surface-container-highest text-primary shadow-sm' : 'text-secondary hover:text-on-surface'}`}
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]">info</span>
            How It Works
          </span>
        </button>
      </div>

      {/* Browse Teams Tab */}
      {activeTab === 'browse' && (
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">diversity_3</span>
              Course Teams
              {teams.length > 0 && (
                <span className="text-xs bg-surface-container-highest text-outline-variant px-2.5 py-1 rounded-full font-bold">
                  {teams.length} {teams.length === 1 ? 'team' : 'teams'}
                </span>
              )}
            </h2>
            {!userTeam && (
              <button 
                onClick={() => setShowCreateModal(true)}
                className="py-2 px-4 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 font-bold text-sm transition-colors flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[16px]">add</span>
                New Team
              </button>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-48 bg-surface-container-lowest rounded-xl border border-outline-variant/10 animate-pulse"></div>
              ))}
            </div>
          ) : teams.length === 0 ? (
            <div className="text-center py-16 bg-surface-container-lowest rounded-xl border-2 border-dashed border-outline-variant/15">
              <span className="material-symbols-outlined text-5xl text-outline-variant/40 mb-4 block">group_off</span>
              <p className="text-lg font-bold text-on-surface mb-2">No Teams Yet</p>
              <p className="text-sm text-outline-variant mb-6">Be the first to create a team for this course!</p>
              {!userTeam && (
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="py-3 px-6 bg-primary text-on-primary rounded-xl hover:bg-primary-fixed-dim font-bold transition-all shadow-md flex items-center gap-2 mx-auto"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  Create First Team
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map(team => {
                const isFull = team.status === 'FULL' || team.memberCount >= (team.max_size || 4);
                const isLocked = team.status === 'LOCKED';
                const vacancies = (team.max_size || 4) - team.memberCount;
                const isUserInTeam = userTeam?.id === team.id;

                let statusColor = 'bg-primary/10 text-primary border-primary/20';
                let btnText = 'Join Team';
                let btnDisabled = false;
                let btnClass = 'bg-primary/10 text-primary hover:bg-primary hover:text-on-primary';

                if (isLocked) {
                  statusColor = 'bg-error-container/20 text-error border-error/20';
                  btnText = 'Locked';
                  btnDisabled = true;
                  btnClass = 'bg-surface-variant text-outline-variant cursor-not-allowed';
                } else if (isFull) {
                  statusColor = 'bg-surface-variant text-outline-variant border-outline-variant/20';
                  btnText = 'Team Full';
                  btnDisabled = true;
                  btnClass = 'bg-surface-variant text-outline-variant cursor-not-allowed';
                }

                if (isUserInTeam) {
                  btnText = 'Your Team';
                  btnDisabled = true;
                  btnClass = 'bg-primary/20 text-primary cursor-default';
                } else if (userTeam) {
                  btnText = 'View';
                  btnDisabled = true;
                  btnClass = 'bg-surface-variant text-outline-variant cursor-not-allowed';
                }

                return (
                  <div 
                    key={team.id} 
                    className={`relative p-5 bg-surface-container-lowest border rounded-xl flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:shadow-lg group ${isUserInTeam ? 'border-primary/40 shadow-md shadow-primary/5' : 'border-outline-variant/10 hover:border-primary/30'}`}
                  >
                    {/* Header */}
                    <div>
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="font-bold text-on-surface text-lg truncate pr-2">{team.name}</h3>
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border shrink-0 ${statusColor}`}>
                          {team.status}
                        </span>
                      </div>

                      {team.description && (
                        <p className="text-xs text-outline-variant mb-3 line-clamp-2">{team.description}</p>
                      )}

                      {/* Stats */}
                      <div className="grid grid-cols-3 gap-2 mb-4">
                        <div className="bg-surface-container p-2 rounded-lg text-center">
                          <p className="text-[10px] text-outline-variant uppercase tracking-wider">Members</p>
                          <p className="font-bold text-on-surface">{team.memberCount}/{team.max_size || 4}</p>
                        </div>
                        <div className="bg-surface-container p-2 rounded-lg text-center">
                          <p className="text-[10px] text-outline-variant uppercase tracking-wider">Open</p>
                          <p className={`font-bold ${vacancies > 0 ? 'text-primary' : 'text-outline-variant'}`}>{vacancies > 0 ? vacancies : '—'}</p>
                        </div>
                        <div className="bg-surface-container p-2 rounded-lg text-center">
                          <p className="text-[10px] text-outline-variant uppercase tracking-wider">Lead</p>
                          <p className="font-bold text-on-surface text-xs truncate">{team.leaderName?.split('@')[0] || '—'}</p>
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <button 
                      onClick={() => !btnDisabled && handleJoinTeam(team.id)}
                      disabled={btnDisabled || actionLoading}
                      className={`w-full py-2.5 rounded-lg text-sm font-bold transition-all disabled:opacity-60 ${btnClass}`}
                    >
                      {actionLoading ? (
                        <span className="material-symbols-outlined animate-spin text-[16px]">refresh</span>
                      ) : btnText}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* How It Works Tab */}
      {activeTab === 'info' && (
        <div className="glass-card p-8 rounded-xl border border-outline-variant/20">
          <h2 className="text-xl font-bold text-on-surface mb-6 flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">school</span>
            How Course Teams Work
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                icon: 'group_add',
                title: 'Form Your Team',
                desc: 'Create or join a team now. Invite classmates and prepare your workspace.'
              },
              {
                step: '02',
                icon: 'assignment',
                title: 'Projects Get Published',
                desc: 'When your instructor releases a project, your team is automatically linked.'
              },
              {
                step: '03',
                icon: 'upload_file',
                title: 'Collaborate & Submit',
                desc: 'Upload files, manage versions, and submit your work — all within your team workspace.'
              }
            ].map(item => (
              <div key={item.step} className="relative p-6 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
                <span className="text-5xl font-black text-primary/10 absolute top-3 right-4">{item.step}</span>
                <span className="material-symbols-outlined text-2xl text-primary mb-3 block">{item.icon}</span>
                <h3 className="font-bold text-on-surface mb-2">{item.title}</h3>
                <p className="text-sm text-outline-variant">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Team Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-slide-up" style={{ animationDuration: '0.2s' }}>
          <div className="bg-surface-container-lowest border border-primary/30 rounded-2xl p-8 max-w-md w-full shadow-2xl shadow-primary/10 relative">
            <button 
              onClick={() => setShowCreateModal(false)} 
              className="absolute top-4 right-4 text-outline-variant hover:text-error transition-colors"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl">group_add</span>
            </div>
            <h3 className="text-2xl font-black text-on-surface text-center mb-2">Create a Team</h3>
            <p className="text-secondary text-center mb-8 text-sm">
              Start a new collaboration team for this course. You'll be the team leader.
            </p>

            <form onSubmit={handleCreateTeam} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-outline-variant ml-1">Team Name *</label>
                <input 
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Team Alpha"
                  className="w-full bg-surface-container-lowest/50 border border-outline-variant/20 rounded-lg py-3 px-4 text-on-surface placeholder:text-outline/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all font-semibold"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-outline-variant ml-1">Description (Optional)</label>
                <textarea 
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  placeholder="Brief description of your team's focus..."
                  rows={3}
                  className="w-full bg-surface-container-lowest/50 border border-outline-variant/20 rounded-lg py-3 px-4 text-on-surface placeholder:text-outline/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all text-sm resize-none"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-3 px-4 bg-surface-container hover:bg-surface-bright text-on-surface font-bold rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={actionLoading || !teamName.trim()}
                  className="flex-1 py-3 px-4 bg-primary text-on-primary hover:bg-primary-fixed-dim font-bold rounded-xl transition-colors flex justify-center items-center gap-2 disabled:opacity-50 shadow-md shadow-primary/20"
                >
                  {actionLoading ? (
                    <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                  ) : (
                    <span className="material-symbols-outlined text-[18px]">add</span>
                  )}
                  {actionLoading ? 'Creating...' : 'Create Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
