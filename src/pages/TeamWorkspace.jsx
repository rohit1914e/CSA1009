import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { teamService } from '../services/teamService';
import { projectService } from '../services/projectService';
import { submissionService } from '../services/submissionService';
import { activityService } from '../services/activityService';
import { useToast } from '../context/ToastContext';
import ReactMarkdown from 'react-markdown';
import TeamMembers from '../components/team/TeamMembers';
import InviteManager from '../components/team/InviteManager';
import SubmissionUploadArea from '../components/upload/SubmissionUploadArea';
import VersionHistory from '../components/upload/VersionHistory';
import { SkeletonLoader } from '../components/common/UI';

export default function TeamWorkspace() {
  const { projectId, teamId, courseId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [team, setTeam] = useState(null);
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [submission, setSubmission] = useState(null);
  const [versions, setVersions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');
  const [urgency, setUrgency] = useState('text-tertiary'); // default
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [isInstructionsExpanded, setIsInstructionsExpanded] = useState(false);
  
  // Polling for activity feed
  useEffect(() => {
    if (!teamId) return;
    const interval = setInterval(async () => {
      try {
        const aData = await activityService.getTeamActivity(teamId);
        setActivities(aData);
      } catch (e) {
        console.error("Activity poll failed", e);
      }
    }, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, [teamId]);

  useEffect(() => {
    fetchWorkspaceData();
  }, [projectId, teamId]);

  useEffect(() => {
    if (!project?.due_date) return;
    
    const interval = setInterval(() => {
      const now = new Date();
      const due = new Date(project.due_date);
      const diff = due - now;
      
      if (diff <= 0) {
        setTimeLeft('Deadline Passed');
        setUrgency('text-error');
        clearInterval(interval);
        return;
      }
      
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / 1000 / 60) % 60);
      setTimeLeft(`${d}d ${h}h ${m}m remaining`);
      
      if (d < 1) setUrgency('text-error animate-pulse');
      else if (d <= 2) setUrgency('text-warning');
      else setUrgency('text-tertiary');
      
    }, 60000);
    
    // Initial call
    const due = new Date(project.due_date);
    const diff = due - new Date();
    if (diff > 0) {
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / 1000 / 60) % 60);
      setTimeLeft(`${d}d ${h}h ${m}m remaining`);
      if (d < 1) setUrgency('text-error animate-pulse');
      else if (d <= 2) setUrgency('text-warning');
      else setUrgency('text-tertiary');
    } else {
      setTimeLeft('Deadline Passed');
      setUrgency('text-error');
    }
    
    return () => clearInterval(interval);
  }, [project?.due_date]);

  const fetchWorkspaceData = async () => {
    try {
      setLoading(true);
      
      const tData = await teamService.getTeamById(teamId);
      const mData = await teamService.getTeamMembers(teamId);

      // Access Protection Check
      const isMember = mData.some(m => m.user_id === user.id);
      if (!isMember) {
        const targetCourseId = tData?.course_id || courseId;
        const backPath = targetCourseId ? `/courses/${targetCourseId}/projects` : '/student-dashboard';
        navigate(backPath, { replace: true });
        return;
      }

      setTeam(tData);
      setMembers(mData);

      // If this is a project-level workspace, load project + submission data
      if (projectId) {
        const pData = await projectService.getProject(projectId);
        setProject(pData);

        try {
          const subData = await submissionService.getSubmissionForTeam(projectId, teamId);
          setSubmission(subData);
          setNotes(subData.notes || '');
          const vData = await submissionService.getFileVersions(subData.id);
          setVersions(vData);
        } catch (subErr) {
          // No submission yet — that's OK for new teams
          console.log('No submission found for team yet');
        }
      }

      const aData = await activityService.getTeamActivity(teamId);
      setActivities(aData);
    } catch (err) {
      console.error(err);
      addToast('Failed to load workspace data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFinalSubmit = async () => {
    try {
      setActionLoading(true);
      const updated = await submissionService.finalSubmit(submission.id);
      setSubmission(updated);
      addToast('Project Submitted Successfully!', 'success');
      // Optimistically update activity feed
      setActivities([{
        id: `opt_${Date.now()}`,
        type: 'SUBMISSION',
        user: user.email,
        action: 'finalized the submission',
        timeAgo: 'just now',
        icon: 'check_circle',
        color: 'text-success'
      }, ...activities]);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    try {
      setSavingNotes(true);
      await submissionService.updateSubmissionNotes(submission.id, notes);
      addToast('Notes saved successfully', 'success');
      // Update activity
      setActivities([{
        id: `opt_${Date.now()}`,
        type: 'NOTE',
        user: user.email,
        action: 'updated submission notes',
        timeAgo: 'just now',
        icon: 'edit_note',
        color: 'text-primary'
      }, ...activities]);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  if (loading && !team) return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="animate-pulse flex flex-col items-center">
        <span className="material-symbols-outlined text-4xl text-primary animate-spin mb-4">refresh</span>
        <p className="text-secondary font-bold tracking-widest uppercase">Initializing Workspace...</p>
      </div>
    </div>
  );

  const isLeader = members.some(m => m.user_id === user.id && m.role === 'Lead');
  const isLocked = project?.status === 'CLOSED' || submission?.status === 'LOCKED' || submission?.status === 'SUBMITTED';

  const targetCourseId = project?.course_id || courseId;
  const backPath = targetCourseId 
    ? `/courses/${targetCourseId}/projects` 
    : (user.role === 'faculty' ? '/faculty-dashboard' : '/student-dashboard');

  return (
    <div className="min-h-screen bg-background text-on-surface p-8">
      <Link to={backPath} className="text-secondary hover:text-primary mb-6 inline-block transition-colors font-semibold">
        &larr; {projectId ? 'Back to Projects' : 'Back to Course'}
      </Link>
      
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 border-b border-outline-variant/20 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-4xl font-black text-primary tracking-tight">{team?.name}</h1>
            <span className={`px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider border
              ${team?.status === 'OPEN' ? 'bg-primary/10 text-primary border-primary/30' : 
                team?.status === 'FULL' ? 'bg-surface-variant text-outline-variant border-outline-variant/30' : 
                'bg-tertiary/10 text-tertiary border-tertiary/30'}`}>
              {team?.status}
            </span>
          </div>
          <p className="text-secondary font-medium">
            {project ? (
              <>Workspace for: <span className="text-on-surface font-bold">{project?.title}</span></>
            ) : (
              <span className="text-outline-variant italic">Pre-project workspace — ready for collaboration</span>
            )}
          </p>
        </div>
        
        {project?.due_date && (
          <div className="text-right bg-surface-container p-4 rounded-xl border border-outline-variant/10 shadow-sm">
            <p className="text-xs text-outline-variant uppercase tracking-widest font-bold mb-1">Project Deadline</p>
            <p className={`text-lg font-mono font-bold flex items-center gap-2 justify-end ${urgency}`}>
              <span className="material-symbols-outlined text-lg">timer</span>
              {timeLeft}
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Team & Management (4 columns) */}
        <div className="lg:col-span-4 space-y-6">
          <TeamMembers 
            team={team} 
            members={members} 
            currentUser={user} 
            onRefresh={fetchWorkspaceData} 
          />
          
          <InviteManager 
            inviteCode={team?.invite_code} 
            isLeader={isLeader} 
          />
          
          {/* Real Activity Feed */}
          <div className="glass-card p-6 rounded-xl border border-outline-variant/20 shadow-sm">
            <h3 className="font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">history</span>
              Team Activity
            </h3>
            {loading && activities.length === 0 ? (
              <SkeletonLoader type="text" count={4} />
            ) : activities.length === 0 ? (
              <p className="text-sm text-outline-variant italic">No activity yet.</p>
            ) : (
              <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2.5 before:-translate-x-px md:before:translate-x-0 md:before:mx-auto before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-outline-variant/20 before:to-transparent">
                {activities.map((act) => (
                  <div key={act.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active animate-slide-up">
                    <div className={`flex items-center justify-center w-6 h-6 rounded-full border border-outline-variant/20 bg-surface-container shrink-0 z-10 ${act.color}`}>
                      <span className="material-symbols-outlined text-[12px]">{act.icon}</span>
                    </div>
                    <div className="w-[calc(100%-2.5rem)] md:w-[calc(50%-1.5rem)] p-3 rounded-lg border border-outline-variant/10 bg-surface-container-low hover:bg-surface-container transition-colors">
                      <p className="text-xs text-on-surface font-bold truncate">{act.user}</p>
                      <p className="text-[10px] text-outline-variant mt-0.5">{act.action}</p>
                      <p className="text-[9px] text-outline-variant/60 font-semibold uppercase mt-1 tracking-wider">{act.timeAgo}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Work & Submissions (8 columns) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Pre-Project Banner */}
          {!projectId && (
            <div className="relative overflow-hidden glass-card p-8 rounded-xl border border-tertiary/20 shadow-sm">
              <div className="absolute top-0 right-0 w-40 h-40 bg-tertiary/5 rounded-full blur-[60px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
              <div className="relative z-10 flex items-start gap-5">
                <div className="w-14 h-14 bg-tertiary/10 text-tertiary rounded-xl flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-3xl">pending_actions</span>
                </div>
                <div>
                  <h3 className="text-lg font-black text-on-surface mb-1">No Active Project Assigned Yet</h3>
                  <p className="text-secondary text-sm mb-4">
                    Your instructor hasn't released assignments yet. Your workspace is ready — manage your team, invite members, and prepare for when projects are published.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {[
                      { icon: 'group', text: 'Manage members' },
                      { icon: 'link', text: 'Share invite link' },
                      { icon: 'chat', text: 'Team activity ready' }
                    ].map(item => (
                      <span key={item.text} className="inline-flex items-center gap-1.5 text-xs font-semibold text-tertiary bg-tertiary/5 px-3 py-1.5 rounded-full border border-tertiary/10">
                        <span className="material-symbols-outlined text-[14px]">{item.icon}</span>
                        {item.text}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Quick Links */}
          <div className="flex flex-wrap gap-4 mb-6">
            <Link to={backPath} className="flex-1 min-w-[200px] glass-card p-4 rounded-xl border border-outline-variant/10 hover:border-primary/30 transition-colors group flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-surface-container-highest text-primary flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <span className="material-symbols-outlined">school</span>
              </div>
              <div>
                <p className="text-sm font-bold text-on-surface">Course Home</p>
                <p className="text-xs text-outline-variant">Return to dashboard</p>
              </div>
            </Link>
            <a href="#" className="flex-1 min-w-[200px] glass-card p-4 rounded-xl border border-outline-variant/10 hover:border-primary/30 transition-colors group flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-surface-container-highest text-tertiary flex items-center justify-center group-hover:bg-tertiary/10 transition-colors">
                <span className="material-symbols-outlined">help</span>
              </div>
              <div>
                <p className="text-sm font-bold text-on-surface">Submission Guide</p>
                <p className="text-xs text-outline-variant">How to format work</p>
              </div>
            </a>
          </div>

          {/* Pinned Instructions */}
          {project?.description && (
            <div className="glass-card rounded-xl border border-outline-variant/20 shadow-sm overflow-hidden mb-6 transition-all duration-300">
              <button 
                onClick={() => setIsInstructionsExpanded(!isInstructionsExpanded)}
                className="w-full p-4 flex items-center justify-between bg-surface-container-lowest hover:bg-surface-container-low transition-colors"
              >
                <div className="flex items-center gap-2 text-primary font-bold">
                  <span className="material-symbols-outlined">push_pin</span>
                  Project Instructions
                </div>
                <span className={`material-symbols-outlined transition-transform duration-300 ${isInstructionsExpanded ? 'rotate-180' : ''}`}>
                  expand_more
                </span>
              </button>
              {isInstructionsExpanded && (
                <div className="p-6 border-t border-outline-variant/10 prose prose-sm max-w-none text-on-surface/80 bg-surface-container-lowest/50">
                  <ReactMarkdown>{project.description}</ReactMarkdown>
                </div>
              )}
            </div>
          )}

          {projectId && submission && (
            <div className="glass-card p-6 rounded-xl border border-outline-variant/20 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
              <div>
                <p className="text-sm text-outline-variant uppercase tracking-widest font-bold mb-1">Submission Status</p>
                <div className="flex items-center gap-3">
                  <span className={`inline-block px-4 py-1.5 rounded-lg text-sm font-bold uppercase tracking-wider border
                    ${submission.status === 'DRAFT' ? 'bg-surface-variant text-outline-variant border-outline-variant/30' : 
                      submission.status === 'SUBMITTED' ? 'bg-primary/20 text-primary border-primary/30' : 
                      'bg-success/20 text-success border-success/30'}`}>
                    {submission.status}
                  </span>
                  {submission.status === 'SUBMITTED' && (
                    <span className="text-success text-sm flex items-center gap-1 font-semibold">
                      <span className="material-symbols-outlined text-[18px]">verified</span>
                      Locked for Grading
                    </span>
                  )}
                </div>
              </div>
              
              {isLeader && submission.status === 'DRAFT' && versions.length > 0 && (
                <button 
                  onClick={handleFinalSubmit}
                  disabled={actionLoading || project?.status === 'CLOSED'}
                  className="py-3 px-8 bg-tertiary text-on-tertiary rounded-xl hover:bg-tertiary-fixed-dim font-black uppercase tracking-wider transition-all disabled:opacity-50 shadow-lg shadow-tertiary/20 flex items-center gap-2"
                >
                  {actionLoading ? (
                    <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                  ) : (
                    <span className="material-symbols-outlined text-[18px]">lock</span>
                  )}
                  {actionLoading ? 'Submitting...' : 'Finalize Submission'}
                </button>
              )}
            </div>
          )}

          {projectId && (
            <SubmissionUploadArea 
              submissionId={submission?.id}
              projectId={projectId}
              teamId={teamId}
              userId={user.id}
              onUploadSuccess={fetchWorkspaceData}
              isLocked={isLocked}
            />
          )}

          {projectId && submission && (
            <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mb-6 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary">edit_note</span>
                  Submission Notes
                </h3>
                {isLeader && !isLocked && (
                  <button 
                    onClick={handleSaveNotes}
                    disabled={savingNotes}
                    className="text-xs font-bold bg-primary/10 text-primary px-3 py-1.5 rounded hover:bg-primary/20 transition-colors disabled:opacity-50 flex items-center gap-1"
                  >
                    {savingNotes ? <span className="material-symbols-outlined animate-spin text-[14px]">refresh</span> : 'Save Notes'}
                  </button>
                )}
              </div>
              {isLocked || !isLeader ? (
                <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-lg p-4 min-h-[100px] text-sm text-on-surface/80 whitespace-pre-wrap">
                  {notes || <span className="text-outline-variant italic">No notes provided.</span>}
                </div>
              ) : (
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add notes for the faculty grading this submission (e.g. division of work, challenges faced, special instructions)..."
                  className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-lg p-4 text-sm text-on-surface focus:outline-none focus:ring-1 focus:ring-primary min-h-[100px] resize-y custom-scrollbar"
                />
              )}
            </div>
          )}

          {projectId && (
            <VersionHistory 
              versions={versions} 
              onDownload={() => {}} 
            />
          )}
        </div>
      </div>
    </div>
  );
}
