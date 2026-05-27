import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../utils/supabase';
import { Link } from 'react-router-dom';
import { activityService } from '../services/activityService';
import { SkeletonLoader } from '../components/common/UI';
import { useToast } from '../context/ToastContext';
import ConfirmDeleteModal from '../components/common/ConfirmDeleteModal';

export default function FacultyDashboard() {
  const { user } = useAuth();
  const { addToast } = useToast();
  
  const [courses, setCourses] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [globalMetrics, setGlobalMetrics] = useState({ totalTeams: 0, activeSubmissions: 0, gradedSubmissions: 0, overdueTeams: 0 });
  const [recentActivity, setRecentActivity] = useState([]);
  const [projectsNearDeadline, setProjectsNearDeadline] = useState([]);
  
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  
  const [courseToDelete, setCourseToDelete] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      // 1. Fetch Courses
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const response = await fetch(`/api/courses?facultyId=${user.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const result = await response.json();
      
      if (!result.success) throw new Error(result.error || 'Failed to fetch courses');
      
      const cData = result.courses;
      setCourses(cData || []);

      if (cData && cData.length > 0) {
        const courseIds = cData.map(c => c.id);

        // Fetch Projects
        const { data: pData } = await supabase.from('projects').select('*').in('course_id', courseIds);
        // Fetch Students
        const { data: mData } = await supabase.from('course_members').select('course_id').in('course_id', courseIds);
        // Fetch Submissions
        const { data: sData } = await supabase.from('submissions').select('id, status, projects(course_id)');

        if (pData) {
          const now = new Date();
          const near = pData.filter(p => p.due_date && new Date(p.due_date) > now && p.status === 'OPEN')
            .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
            .slice(0, 3);
          setProjectsNearDeadline(near);
        }

        // Calculate Metrics
        const courseMetrics = {};
        cData.forEach(c => {
          const courseProjects = pData?.filter(p => p.course_id === c.id) || [];
          const courseStudents = mData?.filter(m => m.course_id === c.id) || [];
          const courseSubmissions = sData?.filter(s => s?.projects?.course_id === c.id) || [];
          const submittedCount = courseSubmissions.filter(s => s.status === 'SUBMITTED').length;
          const gradingPending = submittedCount; // Submitted but not Graded
          
          const isActive = courseProjects.length === 0 || courseProjects.some(p => p.status === 'OPEN');
          
          courseMetrics[c.id] = {
            projectsCount: courseProjects.length,
            studentsCount: courseStudents.length,
            submissionsCount: courseSubmissions.length,
            gradingPending,
            isActive
          };
        });
        setMetrics(courseMetrics);

        // Fetch Total Teams across all courses
        const { data: allTeams } = await supabase.from('teams').select('id, course_id').in('course_id', courseIds);
        const totalTeamsCount = allTeams ? allTeams.length : 0;
        
        // Calculate Global Metrics
        const activeSubs = sData?.filter(s => s.status === 'DRAFT').length || 0;
        const gradedSubs = sData?.filter(s => s.status === 'GRADED').length || 0;
        
        // Overdue Teams
        let overdueCount = 0;
        if (pData && sData) {
          const now = new Date();
          const openProjs = pData.filter(p => p.due_date && new Date(p.due_date) < now);
          if (openProjs.length > 0) {
            const overdueProjIds = openProjs.map(p => p.id);
            const overdueSubs = sData.filter(s => s.status === 'DRAFT' && overdueProjIds.includes(s.projects?.course_id));
            overdueCount = overdueSubs.length;
          }
        }
        
        setGlobalMetrics({
          totalTeams: totalTeamsCount,
          activeSubmissions: activeSubs,
          gradedSubmissions: gradedSubs,
          overdueTeams: overdueCount
        });
        
        // Fetch unified activity for the first active course, or all courses (simplified for now to just fetch from the first few courses)
        const activeCourseIds = cData.filter(c => courseMetrics[c.id]?.isActive).map(c => c.id).slice(0, 3);
        let activities = [];
        for (const cid of activeCourseIds) {
          const acts = await activityService.getCourseActivity(cid);
          activities = [...activities, ...acts];
        }
        activities.sort((a, b) => b.timestamp - a.timestamp);
        setRecentActivity(activities.slice(0, 6));
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    if (!newCourseTitle.trim()) return;
    setActionLoading(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const response = await fetch('/api/courses', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title: newCourseTitle, created_by: user.id })
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Failed to create course');
      setNewCourseTitle('');
      addToast('Course created successfully!', 'success');
      fetchDashboardData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!courseToDelete) return;
    setActionLoading(true);
    try {
      // First attempt to delete directly. If ON DELETE CASCADE is missing, this fails.
      // We will add a fallback manual cleanup if necessary, but assume cascade for now.
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const response = await fetch(`/api/courses/${courseToDelete.id}`, { 
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Failed to delete course');
      
      addToast('Course deleted permanently.', 'success');
      setCourseToDelete(null);
      fetchDashboardData();
    } catch (err) {
      // Manual cascade cleanup fallback if foreign key constraint fails
      if (err.code === '23503') {
        try {
          const { data: projs } = await supabase.from('projects').select('id').eq('course_id', courseToDelete.id);
          const pIds = projs?.map(p => p.id) || [];
          if (pIds.length > 0) {
            const { data: teams } = await supabase.from('teams').select('id').in('project_id', pIds);
            const tIds = teams?.map(t => t.id) || [];
            if (tIds.length > 0) await supabase.from('team_members').delete().in('team_id', tIds);
            if (tIds.length > 0) await supabase.from('teams').delete().in('project_id', pIds);
            const { data: subs } = await supabase.from('submissions').select('id').in('project_id', pIds);
            const sIds = subs?.map(s => s.id) || [];
            if (sIds.length > 0) await supabase.from('evaluations').delete().in('submission_id', sIds);
            if (sIds.length > 0) await supabase.from('file_versions').delete().in('submission_id', sIds);
            await supabase.from('submissions').delete().in('project_id', pIds);
            await supabase.from('projects').delete().eq('course_id', courseToDelete.id);
          }
          await supabase.from('course_members').delete().eq('course_id', courseToDelete.id);
          const retryResponse = await fetch(`/api/courses/${courseToDelete.id}`, { 
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const retryResult = await retryResponse.json();
          if (!retryResult.success) throw new Error(retryResult.error || 'Failed to delete course on retry');
          
          addToast('Course deleted permanently.', 'success');
          setCourseToDelete(null);
          fetchDashboardData();
        } catch (cascadeErr) {
          addToast('Failed to cascade delete course: ' + cascadeErr.message, 'error');
        }
      } else {
        addToast(err.message, 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const activeCourses = courses.filter(c => metrics[c.id]?.isActive);
  const closedCourses = courses.filter(c => !metrics[c.id]?.isActive);

  return (
    <div className="min-h-screen bg-background text-on-surface p-8 relative">
      <header className="flex justify-between items-center mb-12 border-b border-outline-variant/20 pb-6">
        <div>
          <h1 className="text-3xl font-black text-primary uppercase tracking-tight">Faculty Dashboard</h1>
          <p className="text-secondary mt-1 text-sm flex items-center gap-2">
            Welcome back to your control center.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* LEFT COLUMN: Create & Alerts */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass-card p-6 rounded-xl border border-outline-variant/20 shadow-sm">
            <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">add_box</span>
              New Course
            </h2>
            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div>
                <input 
                  type="text" 
                  value={newCourseTitle}
                  onChange={(e) => setNewCourseTitle(e.target.value)}
                  placeholder="Course Title (e.g. CS 101)" 
                  className="w-full bg-surface-container-lowest/50 border border-outline-variant/20 rounded-lg py-3 px-4 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all text-sm font-semibold"
                />
              </div>
              <button disabled={actionLoading} type="submit" className="w-full py-2.5 bg-primary text-on-primary font-bold rounded-lg hover:bg-primary-fixed-dim transition-colors disabled:opacity-50 text-sm flex justify-center items-center gap-2 shadow-sm">
                {actionLoading ? (
                  <span className="material-symbols-outlined animate-spin text-[18px]">refresh</span>
                ) : (
                  <span className="material-symbols-outlined text-[18px]">add</span>
                )}
                Create Course
              </button>
            </form>
          </div>

          <div className="glass-card p-6 rounded-xl border border-outline-variant/20 shadow-sm">
            <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-tertiary">warning</span>
              Approaching Deadlines
            </h2>
            {loading ? (
              <SkeletonLoader type="text" count={3} />
            ) : projectsNearDeadline.length === 0 ? (
              <p className="text-sm text-outline-variant italic">No upcoming deadlines.</p>
            ) : (
              <div className="space-y-3">
                {projectsNearDeadline.map(p => (
                  <div key={p.id} className="p-3 bg-surface-container-lowest border border-outline-variant/10 rounded-lg hover:border-tertiary/30 transition-colors">
                    <p className="font-bold text-sm text-primary truncate">{p.title}</p>
                    <p className="text-xs text-tertiary font-mono mt-1 font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px]">schedule</span>
                      Due: {new Date(p.due_date).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Courses & Submissions */}
        <div className="lg:col-span-3 space-y-8">
          
          {/* Analytics Overview */}
          <section>
            <h2 className="text-2xl font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">analytics</span>
              Analytics Overview
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Teams', value: globalMetrics.totalTeams, icon: 'groups', color: 'text-primary', bg: 'bg-primary/10 border-primary/20' },
                { label: 'Active Drafts', value: globalMetrics.activeSubmissions, icon: 'edit_document', color: 'text-secondary', bg: 'bg-secondary/10 border-secondary/20' },
                { label: 'Graded', value: globalMetrics.gradedSubmissions, icon: 'verified', color: 'text-success', bg: 'bg-success/10 border-success/20' },
                { label: 'Overdue', value: globalMetrics.overdueTeams, icon: 'warning', color: 'text-error', bg: 'bg-error/10 border-error/20' }
              ].map((stat, i) => (
                <div key={i} className={`p-4 rounded-xl border ${stat.bg} flex flex-col justify-center`}>
                  <div className={`w-8 h-8 rounded flex items-center justify-center mb-2 ${stat.color} bg-surface-container-lowest shadow-sm`}>
                    <span className="material-symbols-outlined text-[18px]">{stat.icon}</span>
                  </div>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-outline-variant mb-1">{stat.label}</p>
                  <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold text-on-surface mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">school</span>
              Active Courses
            </h2>
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SkeletonLoader type="card" count={1} />
                <SkeletonLoader type="card" count={1} />
              </div>
            ) : activeCourses.length === 0 ? (
              <div className="p-12 border-2 border-dashed border-outline-variant/20 rounded-xl text-center text-outline-variant flex flex-col items-center">
                <span className="material-symbols-outlined text-5xl mb-4 opacity-50">auto_stories</span>
                <p>No active courses. Create one to get started.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeCourses.map(course => {
                  if (!course.id) return null;
                  return (
                    <div key={course.id} className="relative group p-5 bg-surface-container-low border border-outline-variant/10 rounded-xl hover:border-primary/50 hover:bg-surface-container hover:-translate-y-1 hover:shadow-lg transition-all flex flex-col">
                      <button 
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setCourseToDelete(course); }}
                        className="absolute top-4 right-4 text-outline-variant hover:text-error opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-surface-container-low p-1 rounded-full"
                        title="Delete Course"
                      >
                        <span className="material-symbols-outlined text-[20px]">delete</span>
                      </button>
                      <Link to={`/courses/${course.id}/projects`} className="flex-1 flex flex-col">
                        <div className="flex justify-between items-start mb-4 pr-6">
                          <h3 className="font-bold text-lg text-primary group-hover:text-primary-fixed transition-colors truncate">{course.title}</h3>
                          <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider shrink-0 ml-2">Active</span>
                        </div>
                        <div className="mt-auto grid grid-cols-2 gap-2 text-center">
                          <div className="bg-surface-container-lowest p-2 rounded border border-outline-variant/5">
                            <p className="text-xs text-outline-variant uppercase tracking-widest mb-1">Students</p>
                            <p className="font-bold text-on-surface text-lg">{metrics[course.id]?.studentsCount || 0}</p>
                          </div>
                          <div className="bg-surface-container-lowest p-2 rounded border border-outline-variant/5 group-hover:bg-tertiary/5 transition-colors">
                            <p className="text-[10px] text-tertiary uppercase tracking-widest mb-1">To Grade</p>
                            <p className="font-black text-tertiary text-lg">{metrics[course.id]?.gradingPending || 0}</p>
                          </div>
                        </div>
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <section>
              <h2 className="text-xl font-bold text-on-surface mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary">update</span>
                Recent Activity
              </h2>
              {loading ? (
                <SkeletonLoader type="text" count={4} />
              ) : recentActivity.length === 0 ? (
                <div className="p-8 text-center bg-surface-container-lowest rounded-xl border border-outline-variant/10">
                  <p className="text-sm text-outline-variant italic">No recent activity found.</p>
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
                        <p className="text-xs text-outline-variant mt-0.5 font-medium">
                          {act.timeAgo}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-xl font-bold text-on-surface mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-outline-variant">inventory_2</span>
                Closed Courses
              </h2>
              {loading ? (
                <SkeletonLoader type="text" count={3} />
              ) : closedCourses.length === 0 ? (
                <p className="text-sm text-outline-variant italic">No closed courses.</p>
              ) : (
                <div className="space-y-3">
                  {closedCourses.map(course => {
                    if (!course.id) return null;
                    return (
                    <div key={course.id} className="relative group p-3 bg-surface-container-lowest border border-outline-variant/10 rounded-lg hover:border-outline-variant/50 transition-colors opacity-75 hover:opacity-100 flex justify-between items-center">
                      <Link to={`/courses/${course.id}/projects`} className="flex-1 font-medium text-secondary group-hover:text-on-surface transition-colors truncate">
                        {course.title}
                      </Link>
                      <div className="flex items-center gap-3 ml-2 shrink-0">
                        <span className="text-xs text-outline-variant bg-surface-container px-2 py-1 rounded font-semibold uppercase tracking-wider">Archived</span>
                        <button 
                          onClick={() => setCourseToDelete(course)}
                          className="text-outline-variant hover:text-error opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-full"
                          title="Delete Course"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
                </div>
              )}
            </section>
          </div>

        </div>
      </div>
      
      {/* Delete Confirmation Modal */}
      {courseToDelete && (
        <ConfirmDeleteModal
          title={`Delete Course?`}
          description={`Are you sure you want to delete "${courseToDelete.title}"? This will permanently erase all projects, teams, and submissions within it.`}
          warnings={[
            'All projects and assignments will be deleted',
            'All teams and student memberships will be removed',
            'All file submissions and grades will be lost',
            'This action cannot be undone'
          ]}
          onConfirm={handleDeleteCourse}
          onCancel={() => setCourseToDelete(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
}
