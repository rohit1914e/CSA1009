import { supabase } from '../utils/supabase';
import { formatDistanceToNow } from 'date-fns';

export const activityService = {
  /**
   * Fetches an aggregated stream of activity for a specific team.
   * Pulls in versions, submissions, and member joins.
   */
  async getTeamActivity(teamId) {
    try {
      // 1. Get recent file versions for this team's submission
      const { data: subData } = await supabase
        .from('submissions')
        .select('id')
        .eq('team_id', teamId)
        .single();
        
      let versions = [];
      if (subData) {
        const { data: vData } = await supabase
          .from('file_versions')
          .select('id, version_number, uploaded_at, users(name, email)')
          .eq('submission_id', subData.id)
          .order('uploaded_at', { ascending: false })
          .limit(10);
        
        versions = (vData || []).map(v => ({
          id: `v_${v.id}`,
          type: 'UPLOAD',
          user: v.users?.name || v.users?.email || 'A member',
          action: `uploaded v${v.version_number}`,
          timestamp: new Date(v.uploaded_at),
          icon: 'upload_file',
          color: 'text-primary'
        }));
      }

      // 2. Get team members joining
      const { data: mData } = await supabase
        .from('team_members')
        .select('id, joined_at, role, users(name, email)')
        .eq('team_id', teamId)
        .order('joined_at', { ascending: false })
        .limit(10);

      const members = (mData || []).map(m => ({
        id: `m_${m.id}`,
        type: 'JOIN',
        user: m.users?.name || m.users?.email || 'A member',
        action: m.role === 'Lead' ? 'created the team' : 'joined the team',
        timestamp: new Date(m.joined_at),
        icon: m.role === 'Lead' ? 'stars' : 'person_add',
        color: m.role === 'Lead' ? 'text-tertiary' : 'text-secondary'
      }));

      // Merge and sort
      const combined = [...versions, ...members].sort((a, b) => b.timestamp - a.timestamp);
      
      // Format times
      return combined.map(item => ({
        ...item,
        timeAgo: formatDistanceToNow(item.timestamp, { addSuffix: true })
      }));
    } catch (err) {
      console.warn('Failed to fetch team activity:', err.message);
      return [];
    }
  },

  /**
   * Fetches recent activity for a faculty member's course.
   */
  async getCourseActivity(courseId) {
    try {
      // 1. Recent Submissions
      const { data: subs } = await supabase
        .from('submissions')
        .select('id, status, submitted_at, updated_at, projects(title), teams(name)')
        .eq('projects.course_id', courseId)
        .in('status', ['SUBMITTED', 'GRADED'])
        .order('updated_at', { ascending: false })
        .limit(15);
        
      const activities = (subs || []).filter(s => s.projects !== null).map(s => {
        if (s.status === 'SUBMITTED') {
          return {
            id: `s_${s.id}`,
            type: 'SUBMISSION',
            title: `Team ${s.teams?.name} submitted ${s.projects?.title}`,
            timestamp: new Date(s.submitted_at || s.updated_at),
            icon: 'check_circle',
            color: 'text-success'
          };
        } else {
          return {
            id: `g_${s.id}`,
            type: 'GRADED',
            title: `Evaluated ${s.teams?.name}'s ${s.projects?.title}`,
            timestamp: new Date(s.updated_at),
            icon: 'verified',
            color: 'text-tertiary'
          };
        }
      });

      return activities.sort((a, b) => b.timestamp - a.timestamp).map(item => ({
        ...item,
        timeAgo: formatDistanceToNow(item.timestamp, { addSuffix: true })
      }));
    } catch (err) {
      console.warn('Failed to fetch course activity:', err.message);
      return [];
    }
  }
};
