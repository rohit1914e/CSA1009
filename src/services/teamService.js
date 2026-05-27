import { supabase } from '../utils/supabase';

export const teamService = {
  // Get all teams for a project, including member counts
  async getTeamsForProject(projectId) {
    const { data: teams, error } = await supabase
      .from('teams')
      .select('*, team_members(count)')
      .eq('project_id', projectId);
    
    if (error) throw error;
    
    // Map the count properly for frontend usage
    return teams.map(team => ({
      ...team,
      memberCount: team.team_members[0]?.count || 0
    }));
  },

  async getTeamById(teamId) {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .single();
    if (error) throw error;
    return data;
  },

  async getTeamByInviteCode(inviteCode) {
    const { data, error } = await supabase
      .from('teams')
      .select('*, projects(title)')
      .eq('invite_code', inviteCode)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null; // 0 rows
      throw error;
    }
    return data;
  },

  async getTeamMembers(teamId) {
    const { data, error } = await supabase
      .from('team_members')
      .select(`
        *,
        users:user_id(name, email)
      `)
      .eq('team_id', teamId);
    if (error) throw error;
    return data;
  },

  async createTeam(projectId, name, leaderUserId) {
    // Start transaction-like behavior
    const { data: team, error: teamErr } = await supabase
      .from('teams')
      .insert([{ project_id: projectId, name, status: 'OPEN' }])
      .select()
      .single();
    
    if (teamErr) throw teamErr;

    const { error: memErr } = await supabase
      .from('team_members')
      .insert([{ team_id: team.id, user_id: leaderUserId, role: 'Lead' }]);

    if (memErr) {
      // Rollback technically needed here in a real prod env, but for this demo:
      await supabase.from('teams').delete().eq('id', team.id);
      throw memErr;
    }

    return team;
  },

  async joinTeam(teamId, userId) {
    const team = await this.getTeamById(teamId);
    const { data: members } = await supabase.from('team_members').select('id, user_id').eq('team_id', teamId);
    
    // Manual check for duplication since unique constraint might be missing
    const isAlreadyMember = members?.some(m => m.user_id === userId);
    if (isAlreadyMember) {
      throw new Error('You are already in this team.');
    }

    if (team.status === 'FULL' || team.status === 'LOCKED') {
      throw new Error('Team is not accepting new members.');
    }

    if (members && members.length >= (team.max_size || 4)) {
      // Auto-update status to FULL since it wasn't caught
      await this.updateTeamStatus(teamId, 'FULL');
      throw new Error('Team is at maximum capacity.');
    }

    const { error } = await supabase
      .from('team_members')
      .insert([{ team_id: teamId, user_id: userId, role: 'Member' }]);
    
    if (error) {
      if (error.code === '23505') throw new Error('You are already in this team.'); // Unique violation
      throw error;
    }

    // Check if team is now full
    if (members && members.length + 1 >= team.max_size) {
      await this.updateTeamStatus(teamId, 'FULL');
    }

    return true;
  },

  async leaveTeam(teamId, userId) {
    const { error } = await supabase
      .from('team_members')
      .delete()
      .match({ team_id: teamId, user_id: userId, role: 'Member' }); // only members can leave freely

    if (error) throw error;

    // Check if team is now OPEN
    const team = await this.getTeamById(teamId);
    if (team.status === 'FULL') {
      await this.updateTeamStatus(teamId, 'OPEN');
    }
    return true;
  },

  async kickMember(teamId, leaderUserId, memberToKickId) {
    // Leader verification logic happens in the UI or backend policy, 
    // but we can double check they aren't kicking themselves here
    if (leaderUserId === memberToKickId) throw new Error('Cannot kick yourself.');
    
    const { error } = await supabase
      .from('team_members')
      .delete()
      .match({ team_id: teamId, user_id: memberToKickId });
      
    if (error) throw error;
    
    const team = await this.getTeamById(teamId);
    if (team.status === 'FULL') {
      await this.updateTeamStatus(teamId, 'OPEN');
    }
  },

  async transferLeadership(teamId, currentLeaderId, newLeaderId) {
    // Set new leader
    const { error: err1 } = await supabase
      .from('team_members')
      .update({ role: 'Lead' })
      .match({ team_id: teamId, user_id: newLeaderId });
    if (err1) throw err1;

    // Demote old leader
    const { error: err2 } = await supabase
      .from('team_members')
      .update({ role: 'Member' })
      .match({ team_id: teamId, user_id: currentLeaderId });
    if (err2) throw err2;
    
    return true;
  },

  async updateTeamStatus(teamId, status) {
    const { data, error } = await supabase
      .from('teams')
      .update({ status })
      .eq('id', teamId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // ===== Course-Level Team Methods =====

  // Get all course-level teams (teams with no project assigned yet)
  async getTeamsForCourse(courseId) {
    const { data: teams, error } = await supabase
      .from('teams')
      .select('*, team_members(user_id, role, users:user_id(name, email))')
      .eq('course_id', courseId)
      .is('project_id', null)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (teams || []).map(team => {
      const members = team.team_members || [];
      const memberCount = members.length > 0 && members[0].count !== undefined 
        ? members[0].count 
        : members.length;
      const leader = members.find(m => m.role === 'Lead');
      return {
        ...team,
        memberCount,
        leaderName: leader?.users?.name || leader?.users?.email || 'Unknown',
        team_members: members
      };
    });
  },

  // Create a course-level team (no project_id)
  async createCourseTeam(courseId, name, description, leaderUserId) {
    const { data: team, error: teamErr } = await supabase
      .from('teams')
      .insert([{ 
        course_id: courseId, 
        project_id: null,
        name, 
        description: description || '',
        status: 'OPEN' 
      }])
      .select()
      .single();

    if (teamErr) throw teamErr;

    const { error: memErr } = await supabase
      .from('team_members')
      .insert([{ team_id: team.id, user_id: leaderUserId, role: 'Lead' }]);

    if (memErr) {
      await supabase.from('teams').delete().eq('id', team.id);
      throw memErr;
    }

    return team;
  },

  // Attach all unattached course teams to a newly created project
  async attachTeamsToProject(courseId, projectId) {
    const { data, error } = await supabase
      .from('teams')
      .update({ project_id: projectId })
      .eq('course_id', courseId)
      .is('project_id', null)
      .select();

    if (error) throw error;
    return data;
  },

  // Check if user is already in any team in a course
  async getUserCourseTeam(courseId, userId) {
    const { data, error } = await supabase
      .from('team_members')
      .select('team_id, teams(id, name, course_id, project_id)')
      .eq('user_id', userId);

    if (error) throw error;
    
    const courseTeam = data?.find(m => m.teams?.course_id === courseId && m.teams?.project_id === null);
    return courseTeam ? courseTeam.teams : null;
  },

  // Attach specific teams to a project (for manual selection mode)
  async attachSelectedTeamsToProject(teamIds, projectId) {
    const { data, error } = await supabase
      .from('teams')
      .update({ project_id: projectId })
      .in('id', teamIds)
      .select();

    if (error) throw error;
    return data;
  },

  // Get all teams for a course with aggregated stats (for faculty panel)
  async getTeamsWithStatsForCourse(courseId) {
    // Get all teams in this course (both attached and unattached)
    const { data: teams, error } = await supabase
      .from('teams')
      .select('*, team_members(user_id, role, users:user_id(name, email)), projects(title)')
      .eq('course_id', courseId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Get upload counts per team
    const teamIds = (teams || []).map(t => t.id);
    let uploadCounts = {};
    
    if (teamIds.length > 0) {
      const { data: subs } = await supabase
        .from('submissions')
        .select('id, team_id')
        .in('team_id', teamIds);
      
      if (subs && subs.length > 0) {
        const subIds = subs.map(s => s.id);
        const { data: versions } = await supabase
          .from('file_versions')
          .select('submission_id')
          .in('submission_id', subIds);
        
        // Map submission_id back to team_id
        const subToTeam = {};
        subs.forEach(s => { subToTeam[s.id] = s.team_id; });
        
        (versions || []).forEach(v => {
          const tId = subToTeam[v.submission_id];
          if (tId) uploadCounts[tId] = (uploadCounts[tId] || 0) + 1;
        });
      }
    }

    return (teams || []).map(team => {
      const members = team.team_members || [];
      const leader = members.find(m => m.role === 'Lead');
      return {
        ...team,
        memberCount: members.length,
        leaderName: leader?.users?.name || leader?.users?.email || 'Unknown',
        projectTitle: team.projects?.title || null,
        uploadCount: uploadCounts[team.id] || 0,
        team_members: members
      };
    });
  },

  // Rename a team
  async renameTeam(teamId, newName) {
    const { data, error } = await supabase
      .from('teams')
      .update({ name: newName })
      .eq('id', teamId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // Delete a team with cascade cleanup
  async deleteTeam(teamId) {
    // 1. Delete team members
    await supabase.from('team_members').delete().eq('team_id', teamId);
    
    // 2. Delete submissions and file versions
    const { data: subs } = await supabase.from('submissions').select('id').eq('team_id', teamId);
    if (subs && subs.length > 0) {
      const subIds = subs.map(s => s.id);
      await supabase.from('file_versions').delete().in('submission_id', subIds);
      await supabase.from('submissions').delete().eq('team_id', teamId);
    }
    
    // 3. Delete team invitations if any
    await supabase.from('team_invitations').delete().eq('team_id', teamId).catch(() => {});
    
    // 4. Delete team
    const { error } = await supabase.from('teams').delete().eq('id', teamId);
    if (error) throw error;
  },

  // Move a team to a different project (or unattach)
  async moveTeamToProject(teamId, newProjectId) {
    const updateData = newProjectId === '__none__' 
      ? { project_id: null } 
      : { project_id: newProjectId };
      
    const { data, error } = await supabase
      .from('teams')
      .update(updateData)
      .eq('id', teamId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // Get ALL teams for a course (both attached and unattached)
  async getAllTeamsForCourse(courseId) {
    const { data, error } = await supabase
      .from('teams')
      .select('*, team_members(count)')
      .eq('course_id', courseId)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    return (data || []).map(team => ({
      ...team,
      memberCount: team.team_members?.[0]?.count || 0
    }));
  }
};
