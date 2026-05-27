import React, { useState, useEffect } from 'react';
import { teamService } from '../../services/teamService';

export default function AttachTeamsModal({ courseId, projectId, onClose, onAttached }) {
  const [mode, setMode] = useState('all'); // 'all' | 'select' | 'fresh'
  const [teams, setTeams] = useState([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [attaching, setAttaching] = useState(false);

  useEffect(() => {
    fetchCourseTeams();
  }, [courseId]);

  const fetchCourseTeams = async () => {
    try {
      const data = await teamService.getTeamsForCourse(courseId);
      setTeams(data);
      setSelectedTeamIds(data.map(t => t.id));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleTeam = (teamId) => {
    setSelectedTeamIds(prev => 
      prev.includes(teamId) 
        ? prev.filter(id => id !== teamId) 
        : [...prev, teamId]
    );
  };

  const handleAttach = async () => {
    setAttaching(true);
    try {
      if (mode === 'fresh') {
        // Skip attachment
        onAttached(0);
        return;
      }

      const idsToAttach = mode === 'all' 
        ? teams.map(t => t.id) 
        : selectedTeamIds;

      if (idsToAttach.length > 0) {
        await teamService.attachSelectedTeamsToProject(idsToAttach, projectId);
      }
      
      onAttached(idsToAttach.length);
    } catch (err) {
      console.error(err);
    } finally {
      setAttaching(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
        <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-2xl p-8 max-w-md w-full shadow-2xl text-center">
          <span className="material-symbols-outlined text-4xl text-primary animate-spin mb-4 block">progress_activity</span>
          <p className="text-secondary font-bold">Checking for existing teams...</p>
        </div>
      </div>
    );
  }

  // If no course teams exist, auto-close
  if (teams.length === 0) {
    setTimeout(() => onAttached(0), 0);
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-slide-up" style={{ animationDuration: '0.2s' }}>
      <div className="bg-surface-container-lowest border border-primary/30 rounded-2xl p-8 max-w-lg w-full shadow-2xl shadow-primary/10 relative max-h-[85vh] overflow-y-auto custom-scrollbar">
        <button 
          onClick={onClose} 
          disabled={attaching}
          className="absolute top-4 right-4 text-outline-variant hover:text-error transition-colors"
        >
          <span className="material-symbols-outlined">close</span>
        </button>

        <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
          <span className="material-symbols-outlined text-3xl">link</span>
        </div>
        
        <h3 className="text-2xl font-black text-on-surface text-center mb-2">Attach Existing Course Teams?</h3>
        <p className="text-secondary text-center mb-6 text-sm">
          {teams.length} team{teams.length !== 1 ? 's' : ''} already exist in this course. Would you like to attach them to this project?
        </p>

        {/* Mode Selection */}
        <div className="space-y-3 mb-6">
          {[
            { value: 'all', label: 'Attach all current course teams', icon: 'select_all', desc: `All ${teams.length} teams will be linked to this project` },
            { value: 'select', label: 'Select teams manually', icon: 'checklist', desc: 'Choose which teams to attach' },
            { value: 'fresh', label: 'Start fresh — no attachments', icon: 'restart_alt', desc: 'Students will create new teams for this project' }
          ].map(opt => (
            <button
              key={opt.value}
              onClick={() => setMode(opt.value)}
              className={`w-full p-4 rounded-xl border text-left transition-all flex items-start gap-4 ${
                mode === opt.value 
                  ? 'border-primary/50 bg-primary/5 shadow-sm' 
                  : 'border-outline-variant/10 hover:border-outline-variant/30 bg-surface-container-lowest'
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center transition-colors ${
                mode === opt.value ? 'border-primary bg-primary' : 'border-outline-variant'
              }`}>
                {mode === opt.value && <div className="w-2 h-2 bg-on-primary rounded-full"></div>}
              </div>
              <div>
                <p className="font-bold text-sm text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px] text-primary">{opt.icon}</span>
                  {opt.label}
                </p>
                <p className="text-xs text-outline-variant mt-0.5">{opt.desc}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Manual Selection */}
        {mode === 'select' && (
          <div className="mb-6 space-y-2 p-4 bg-surface-container rounded-xl border border-outline-variant/10">
            <div className="flex justify-between items-center mb-3">
              <p className="text-xs font-bold uppercase tracking-widest text-outline-variant">Select Teams</p>
              <button 
                onClick={() => setSelectedTeamIds(selectedTeamIds.length === teams.length ? [] : teams.map(t => t.id))}
                className="text-xs text-primary font-semibold hover:underline"
              >
                {selectedTeamIds.length === teams.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            {teams.map(team => (
              <label 
                key={team.id} 
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                  selectedTeamIds.includes(team.id) 
                    ? 'border-primary/30 bg-primary/5' 
                    : 'border-outline-variant/10 hover:bg-surface-container-low'
                }`}
              >
                <input 
                  type="checkbox" 
                  checked={selectedTeamIds.includes(team.id)}
                  onChange={() => toggleTeam(team.id)}
                  className="w-4 h-4 accent-primary"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm text-on-surface truncate">{team.name}</p>
                  <p className="text-xs text-outline-variant">{team.memberCount} member{team.memberCount !== 1 ? 's' : ''} · Led by {team.leaderName?.split('@')[0]}</p>
                </div>
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border shrink-0 ${
                  team.status === 'OPEN' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-surface-variant text-outline-variant border-outline-variant/20'
                }`}>{team.status}</span>
              </label>
            ))}
          </div>
        )}

        {/* Team Preview (for 'all' mode) */}
        {mode === 'all' && teams.length > 0 && (
          <div className="mb-6 p-4 bg-surface-container rounded-xl border border-outline-variant/10">
            <p className="text-xs font-bold uppercase tracking-widest text-outline-variant mb-3">Teams to attach</p>
            <div className="flex flex-wrap gap-2">
              {teams.map(team => (
                <span key={team.id} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/10 px-3 py-1.5 rounded-full border border-primary/15">
                  <span className="material-symbols-outlined text-[12px]">groups</span>
                  {team.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button 
            onClick={onClose}
            disabled={attaching}
            className="flex-1 py-3 px-4 bg-surface-container hover:bg-surface-bright text-on-surface font-bold rounded-xl transition-colors disabled:opacity-50"
          >
            Skip
          </button>
          <button 
            onClick={handleAttach}
            disabled={attaching || (mode === 'select' && selectedTeamIds.length === 0)}
            className="flex-1 py-3 px-4 bg-primary text-on-primary hover:bg-primary-fixed-dim font-bold rounded-xl transition-colors flex justify-center items-center gap-2 disabled:opacity-50 shadow-md shadow-primary/20"
          >
            {attaching ? (
              <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
            ) : (
              <span className="material-symbols-outlined text-[18px]">link</span>
            )}
            {attaching ? 'Attaching...' : mode === 'fresh' ? 'Continue' : `Attach ${mode === 'all' ? teams.length : selectedTeamIds.length} Team${(mode === 'all' ? teams.length : selectedTeamIds.length) !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}
