import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../utils/supabase';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { SkeletonLoader } from '../components/common/UI';

export default function StudentDashboard() {
  const { logout, user } = useAuth();
  const { addToast } = useToast();
  
  const [availableCourses, setAvailableCourses] = useState([]);
  const [joinedCourses, setJoinedCourses] = useState([]);
  const [pendingSubmissions, setPendingSubmissions] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [activeTeams, setActiveTeams] = useState([]);
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const fetchDashboardData = async () => {
    // 1. Fetch Enrolled Courses
    const { data: members, error: memError } = await supabase
      .from('course_members')
      .select('course_id')
      .eq('user_id', user.id);
      
    if (memError) return addToast(memError.message, 'error');
    
    const joinedIds = members.map(m => m.course_id);
    let joined = [];

    if (joinedIds.length > 0) {
      const { data } = await supabase.from('courses').select('*').in('id', joinedIds);
      joined = data || [];
      setJoinedCourses(joined);
    }

    // 2. Fetch Available Courses
    const { data: all } = await supabase.from('courses').select('*');
    if (all) {
      setAvailableCourses(all.filter(c => !joinedIds.includes(c.id)));
    }

    // 3. Fetch Pending Submissions and Teams
    const { data: userTeams } = await supabase.from('team_members').select('team_id').eq('user_id', user.id);
    if (userTeams && userTeams.length > 0) {
      const teamIds = userTeams.map(t => t.team_id);
      
      // Fetch full team data with project
      const { data: fullTeams } = await supabase
        .from('teams')
        .select('*, projects(title, due_date, status, course_id), team_members(count)')
        .in('id', teamIds);
        
      if (fullTeams) {
        // Find active project teams
        const active = fullTeams.filter(t => t.projects && t.projects.status === 'OPEN');
        setActiveTeams(active);
      }

      // Fetch submissions for these teams that are not graded
      const { data: subs } = await supabase
        .from('submissions')
        .select('*, projects(title, due_date, course_id, status), teams(name)')
        .in('team_id', teamIds)
        .in('status', ['DRAFT', 'SUBMITTED', 'GRADED']);
        
      if (subs) setPendingSubmissions(subs);

      // Fetch Recent Activity for these teams
      let acts = [];
      for (const tid of teamIds.slice(0, 3)) { // limit to 3 teams for perf
        const teamActs = await activityService.getTeamActivity(tid);
        acts = [...acts, ...teamActs];
      }
      acts.sort((a, b) => b.timestamp - a.timestamp);
      setRecentActivity(acts.slice(0, 8));
    }

    // 4. Fetch Team Invitations
    const { data: invs, error: invErr } = await supabase
      .from('team_invitations')
      .select('*, teams(name, project_id)')
      .eq('invited_email', user.email)
      .eq('status', 'PENDING');
      
    if (!invErr && invs) {
      setInvitations(invs);
    }
    
    setLoading(false);
  };

  const handleJoinCourse = async (courseId) => {
    setLoading(true);
    try {
      const { error } = await supabase.from('course_members').insert([
        { course_id: courseId, user_id: user.id, role: 'student' }
      ]);
      if (error) throw error;
      addToast('Successfully enrolled in course!', 'success');
      fetchDashboardData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRespondToInvite = async (inviteId, accept) => {
    // Simplified logic, depends on teamService integration
    try {
      const status = accept ? 'ACCEPTED' : 'REJECTED';
      const { error } = await supabase.from('team_invitations').update({ status }).eq('id', inviteId);
      if (error) throw error;
      
      // If accepted, join team (needs project context, omitted here for brevity, usually handled by a redirect or backend RPC)
      // For now, we just update the status to unblock UI.
      addToast(accept ? 'Invitation accepted!' : 'Invitation declined', 'success');
      fetchDashboardData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const getStatusBadge = (status, dueDate) => {
    const isOverdue = dueDate && new Date(dueDate) < new Date() && status !== 'SUBMITTED' && status !== 'GRADED';
    
    if (isOverdue) return <span className="px-2 py-0.5 text-[10px] font-bold bg-error-container text-error rounded uppercase tracking-wider animate-pulse">Overdue</span>;
    
    // Calculate urgency
    const daysLeft = dueDate ? Math.ceil((new Date(dueDate) - new Date()) / (1000 * 60 * 60 * 24)) : 99;
    if (daysLeft <= 2 && status === 'DRAFT') {
       return <span className="px-2 py-0.5 text-[10px] font-bold bg-tertiary/20 text-tertiary rounded uppercase tracking-wider animate-pulse">Due Soon</span>;
    }

    if (status === 'DRAFT') return <span className="px-2 py-0.5 text-[10px] font-bold bg-surface-variant text-outline-variant rounded uppercase tracking-wider">Draft</span>;
    if (status === 'SUBMITTED') return <span className="px-2 py-0.5 text-[10px] font-bold bg-primary/20 text-primary rounded uppercase tracking-wider">Submitted</span>;
    if (status === 'GRADED') return <span className="px-2 py-0.5 text-[10px] font-bold bg-success/20 text-success rounded uppercase tracking-wider">Graded</span>;
    return null;
  };

  return (
    <div className="min-h-screen bg-background text-on-surface p-8">
      <header className="flex justify-between items-center mb-12 border-b border-outline-variant/20 pb-6">
        <div>
          <h1 className="text-3xl font-black text-primary uppercase tracking-tight">Student Dashboard</h1>
          <p className="text-secondary mt-1 text-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-sm">account_circle</span>
            {user?.email}
          </p>
        </div>
        <button onClick={logout} className="px-6 py-2 bg-surface-container-highest text-primary font-semibold rounded-lg hover:bg-surface-bright transition-colors flex items-center gap-2">
          <span className="material-symbols-outlined text-sm">logout</span>
          Sign Out
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* LEFT COLUMN: Alerts & Invitations */}
        <div className="lg:col-span-1 space-y-6">
          
          <div className="glass-card p-6 rounded-xl border border-outline-variant/20">
            <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-tertiary">assignment_late</span>
              Pending Actions
            </h2>
            {pendingSubmissions.filter(s => s.status === 'DRAFT').length === 0 ? (
              <p className="text-sm text-outline-variant italic">All caught up!</p>
            ) : (
              <div className="space-y-3">
                {pendingSubmissions.filter(s => s.status === 'DRAFT' && s.projects?.status === 'OPEN').map(sub => {
                  if (!sub.projects?.course_id || !sub.team_id) return null;
                  return (
                    <Link to={`/courses/${sub.projects.course_id}/teams/${sub.team_id}`} key={sub.id} className="block p-3 bg-surface-container border border-outline-variant/10 rounded-lg hover:border-primary/50 transition-colors">
                      <p className="font-bold text-sm text-primary truncate">{sub.projects?.title}</p>
                      <div className="flex justify-between items-center mt-2">
                        <span className="text-xs text-outline-variant">Team: {sub.teams?.name}</span>
                        {getStatusBadge(sub.status, sub.projects?.due_date)}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="glass-card p-6 rounded-xl border border-outline-variant/20">
            <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">mail</span>
              Team Invitations
            </h2>
            {invitations.length === 0 ? (
              <p className="text-sm text-outline-variant italic mt-4">No pending invitations.</p>
            ) : (
              <div className="space-y-3 mt-4">
                {invitations.map(inv => (
                  <div key={inv.id} className="p-3 bg-surface-container border border-outline-variant/10 rounded-lg">
                    <p className="font-bold text-sm text-on-surface">{inv.teams?.name}</p>
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => handleRespondToInvite(inv.id, true)} className="flex-1 py-1.5 bg-primary/20 text-primary text-xs font-bold rounded hover:bg-primary/30 transition-colors">Accept</button>
                      <button onClick={() => handleRespondToInvite(inv.id, false)} className="flex-1 py-1.5 bg-surface-variant text-outline-variant text-xs font-bold rounded hover:bg-surface-bright transition-colors">Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Main Content */}
        <div className="lg:col-span-3 space-y-8">
          
          {/* Active Teams Banner */}
          {activeTeams.length > 0 && (
            <section>
              <h2 className="text-2xl font-bold text-on-surface mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">group</span>
                Active Teams
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeTeams.map(team => {
                  if (!team.projects?.course_id || !team.id) return null;
                  const daysLeft = team.projects?.due_date ? Math.ceil((new Date(team.projects.due_date) - new Date()) / (1000 * 60 * 60 * 24)) : null;
                  return (
                    <div key={team.id} className="glass-card p-5 rounded-xl border border-primary/20 shadow-md shadow-primary/5 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-start mb-2">
                          <h3 className="font-bold text-lg text-primary truncate pr-2">{team.name}</h3>
                          <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border bg-primary/10 text-primary border-primary/20">
                            {team.team_members?.[0]?.count || 1} Members
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-secondary mb-1 truncate">{team.projects?.title}</p>
                        {team.projects?.due_date && (
                          <p className={`text-xs font-bold flex items-center gap-1 ${daysLeft <= 2 ? 'text-error animate-pulse' : 'text-outline-variant'}`}>
                            <span className="material-symbols-outlined text-[14px]">schedule</span>
                            {daysLeft > 0 ? `${daysLeft} days left` : 'Due today'}
                          </p>
                        )}
                      </div>
                      <Link 
                        to={`/courses/${team.projects.course_id}/teams/${team.id}`}
                        className="mt-5 w-full py-2.5 bg-primary text-on-primary rounded-lg font-bold flex items-center justify-center gap-2 hover:bg-primary-fixed-dim transition-colors"
                      >
                        Open Workspace
                        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          
          <section>
            <h2 className="text-2xl font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">school</span>
              Your Courses
            </h2>
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SkeletonLoader type="card" count={2} />
              </div>
            ) : joinedCourses.length === 0 ? (
              <div className="p-8 border-2 border-dashed border-outline-variant/20 rounded-xl text-center text-outline-variant flex flex-col items-center">
                <span className="material-symbols-outlined text-5xl mb-4 opacity-50">auto_stories</span>
                You have not enrolled in any courses yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {joinedCourses.map(course => {
                  if (!course.id) return null;
                  return (
                    <Link to={`/courses/${course.id}/projects`} key={course.id} className="p-5 bg-surface-container-low border border-outline-variant/10 rounded-xl hover:border-primary/50 hover:bg-surface-container hover:-translate-y-1 hover:shadow-lg transition-all group flex flex-col min-h-[140px]">
                      <h3 className="font-bold text-lg text-primary group-hover:text-primary-fixed transition-colors mb-4">{course.title}</h3>
                      <div className="mt-auto w-full py-2.5 bg-surface-container-highest text-secondary rounded-lg group-hover:bg-primary/20 group-hover:text-primary transition-colors text-center text-sm font-bold flex items-center justify-center gap-2">
                        View Workspace
                        <span className="material-symbols-outlined text-[16px] transition-transform group-hover:translate-x-1">arrow_forward</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <section>
              <h2 className="text-xl font-bold text-on-surface mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-outline-variant">public</span>
                Available Courses
              </h2>
              {loading ? (
                <SkeletonLoader type="card" count={1} />
              ) : availableCourses.length === 0 ? (
                <p className="text-sm text-outline-variant italic bg-surface-container-lowest p-6 rounded-xl border border-outline-variant/10 text-center">No new courses available to join.</p>
              ) : (
                <div className="space-y-3">
                  {availableCourses.map(course => (
                    <div key={course.id} className="p-4 bg-surface-container-lowest border border-outline-variant/10 rounded-xl flex justify-between items-center group">
                      <h3 className="font-bold text-sm text-secondary truncate mr-4">{course.title}</h3>
                      <button 
                        disabled={loading}
                        onClick={() => handleJoinCourse(course.id)}
                        className="py-1.5 px-4 bg-primary/10 text-primary text-xs font-bold rounded hover:bg-primary hover:text-on-primary transition-colors disabled:opacity-50 shrink-0"
                      >
                        Enroll
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-xl font-bold text-on-surface mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary">update</span>
                Recent Activity
              </h2>
              {loading ? (
                <SkeletonLoader type="text" count={3} />
              ) : recentActivity.length === 0 ? (
                <div className="p-6 text-center bg-surface-container-lowest rounded-xl border border-outline-variant/10">
                  <p className="text-sm text-outline-variant italic">No recent activity.</p>
                </div>
              ) : (
                <div className="space-y-3 relative before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-outline-variant/20 before:to-transparent">
                  {recentActivity.map(act => (
                    <div key={act.id} className="relative flex items-center gap-4 group is-active animate-slide-up">
                      <div className={`flex items-center justify-center w-8 h-8 rounded-full border border-outline-variant/20 bg-surface-container shrink-0 z-10 ${act.color}`}>
                        <span className="material-symbols-outlined text-[14px]">{act.icon}</span>
                      </div>
                      <div className="flex-1 p-3 rounded-lg border border-outline-variant/10 bg-surface-container-low hover:bg-surface-container transition-colors">
                        <p className="text-sm font-bold text-on-surface">{act.title}</p>
                        <p className="text-xs text-outline-variant mt-0.5 font-medium">{act.timeAgo}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

        </div>
      </div>
    </div>
  );
}
