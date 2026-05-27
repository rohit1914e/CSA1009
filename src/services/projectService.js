import { supabase } from '../utils/supabase';

export const projectService = {
  // Fetch a single project by ID
  async getProject(projectId) {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();
    if (error) throw error;
    return data;
  },

  // Fetch all projects for a specific course
  async getProjectsForCourse(courseId) {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('course_id', courseId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  },

  // Create a new project
  async createProject(courseId, title, dueDate = null) {
    const { data, error } = await supabase
      .from('projects')
      .insert([{ course_id: courseId, title, due_date: dueDate, status: 'OPEN' }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // Update project status (OPEN, ACTIVE, CLOSED)
  async updateProjectStatus(projectId, status) {
    const { data, error } = await supabase
      .from('projects')
      .update({ status })
      .eq('id', projectId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // Delete a project (with cascade cleanup handled by database foreign keys if set, else do manual cleanup)
  async deleteProject(projectId) {
    // First delete file versions linked to submissions of this project
    const { data: subs } = await supabase.from('submissions').select('id').eq('project_id', projectId);
    if (subs && subs.length > 0) {
      const subIds = subs.map(s => s.id);
      await supabase.from('file_versions').delete().in('submission_id', subIds);
    }
    
    // Delete submissions
    await supabase.from('submissions').delete().eq('project_id', projectId);
    
    // Unlink teams from this project
    await supabase.from('teams').update({ project_id: null }).eq('project_id', projectId);

    // Finally delete project
    const { error } = await supabase.from('projects').delete().eq('id', projectId);
    if (error) throw error;
  }
};
