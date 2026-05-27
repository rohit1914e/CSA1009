import React, { useState } from 'react';
import { teamService } from '../../services/teamService';
import { useToast } from '../../context/ToastContext';

export default function TeamMembers({ team, members, currentUser, onRefresh }) {
  const { addToast } = useToast();
  const isLeader = members.some(m => m.user_id === currentUser.id && m.role === 'Lead');
  
  // State for inline confirmations: { type: 'kick' | 'transfer', memberId: string } | null
  const [confirmAction, setConfirmAction] = useState(null);

  const handleKick = async (memberId) => {
    try {
      await teamService.kickMember(team.id, currentUser.id, memberId);
      addToast('Member removed from team', 'success');
      setConfirmAction(null);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleTransfer = async (newLeaderId) => {
    try {
      await teamService.transferLeadership(team.id, currentUser.id, newLeaderId);
      addToast('Leadership transferred successfully', 'success');
      setConfirmAction(null);
      onRefresh();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleLeave = async () => {
    if (isLeader && members.length > 1) {
      addToast('You must transfer leadership before leaving the team.', 'error');
      return;
    }
    if (!window.confirm('Are you sure you want to leave this team?')) return;
    try {
      await teamService.leaveTeam(team.id, currentUser.id);
      window.location.href = team.course_id ? `/courses/${team.course_id}/projects` : '/student-dashboard';
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mb-6">
      <div className="flex justify-between items-center mb-4 border-b border-outline-variant/20 pb-4">
        <h3 className="text-xl font-bold text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">groups</span>
          Team Members
        </h3>
        <span className="text-sm font-bold text-outline-variant bg-surface-container-highest px-3 py-1 rounded-full">
          {members.length} / {team.max_size}
        </span>
      </div>
      
      <div className="space-y-3">
        {members.map(member => {
          const isMe = member.user_id === currentUser.id;
          const memberIsLeader = member.role === 'Lead';
          // Fake online indicator (just for realism, hash user_id to determine online)
          const isOnline = (member.user_id.charCodeAt(0) + Date.now().toString().slice(-1)) % 3 !== 0;
          const isConfirming = confirmAction?.memberId === member.user_id;
          
          return (
            <div key={member.id} className="p-3 bg-surface-container-lowest border border-outline-variant/10 rounded-xl hover:bg-surface-container-low transition-colors group">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg
                      ${memberIsLeader ? 'bg-primary text-on-primary' : 'bg-surface-variant text-on-surface'}`}
                    >
                      {member.users?.name?.charAt(0) || member.users?.email?.charAt(0) || 'S'}
                    </div>
                    {isOnline && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-success border-2 border-surface-container-lowest rounded-full"></span>
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-on-surface text-sm">
                      {member.users?.name || member.users?.email || `Student ${member.user_id.substring(0, 6)}`} 
                      {isMe && <span className="ml-2 text-[10px] text-outline-variant uppercase tracking-widest">(You)</span>}
                    </p>
                    <p className="text-xs text-outline-variant flex items-center gap-1 mt-0.5">
                      {memberIsLeader && <span className="material-symbols-outlined text-[12px] text-primary">stars</span>}
                      {member.role}
                      <span className="mx-1">•</span>
                      {isOnline ? <span className="text-success">Online</span> : <span>Offline</span>}
                    </p>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  {isLeader && !isMe && !isConfirming && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                      <button 
                        onClick={() => setConfirmAction({ type: 'transfer', memberId: member.user_id })}
                        className="w-8 h-8 flex items-center justify-center bg-surface-container hover:bg-primary/20 text-primary rounded-full transition-colors"
                        title="Make Lead"
                      >
                        <span className="material-symbols-outlined text-[16px]">stars</span>
                      </button>
                      <button 
                        onClick={() => setConfirmAction({ type: 'kick', memberId: member.user_id })}
                        className="w-8 h-8 flex items-center justify-center bg-surface-container hover:bg-error/20 text-error rounded-full transition-colors"
                        title="Remove Member"
                      >
                        <span className="material-symbols-outlined text-[16px]">person_remove</span>
                      </button>
                    </div>
                  )}
                  {isMe && !isLeader && (
                    <button 
                      onClick={handleLeave}
                      className="text-xs py-1.5 px-3 bg-error-container/20 hover:bg-error/20 text-error rounded transition-colors"
                    >
                      Leave Team
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Confirmation */}
              {isConfirming && (
                <div className="mt-3 p-3 bg-surface-container rounded-lg border border-primary/20 flex items-center justify-between animate-slide-up">
                  <p className="text-xs text-on-surface font-semibold">
                    {confirmAction.type === 'kick' ? 'Remove this member from the team?' : 'Transfer leadership to this member?'}
                  </p>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setConfirmAction(null)}
                      className="text-xs py-1 px-3 bg-surface-variant text-outline-variant hover:bg-surface-bright rounded transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={() => confirmAction.type === 'kick' ? handleKick(member.user_id) : handleTransfer(member.user_id)}
                      className={`text-xs py-1 px-3 font-bold rounded transition-colors text-on-primary ${confirmAction.type === 'kick' ? 'bg-error hover:bg-error/80' : 'bg-primary hover:bg-primary/80'}`}
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              )}

            </div>
          );
        })}
      </div>
    </div>
  );
}
