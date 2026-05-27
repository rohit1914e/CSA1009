import { supabase } from '../utils/supabase';
import { storageService } from './storageService';

export const submissionService = {
  // Get the active submission for a team in a project
  async getSubmissionForTeam(projectId, teamId) {
    // Use .order().limit(1) instead of .single() to gracefully handle
    // duplicate submissions (caused by React StrictMode double-mount or race conditions).
    // .single() throws PGRST116 for both 0 AND >1 rows, which caused an infinite
    // duplication loop: error → null data → create new row → next call finds >1 → repeat.
    const { data: rows, error } = await supabase
      .from('submissions')
      .select('*')
      .eq('project_id', projectId)
      .eq('team_id', teamId)
      .order('id', { ascending: true })
      .limit(1);
      
    if (error) throw error;

    let submission = rows && rows.length > 0 ? rows[0] : null;

    // If no submission exists, initialize a DRAFT
    if (!submission) {
      const { data: newSub, error: insertErr } = await supabase
        .from('submissions')
        .insert([{ project_id: projectId, team_id: teamId, status: 'DRAFT' }])
        .select()
        .single();
        
      if (insertErr) {
        // 23505 is the Postgres code for unique_violation.
        // This completely solves the React StrictMode double-mount race condition
        // because the database blocked the duplicate, allowing us to safely retrieve
        // the one that won the race.
        if (insertErr.code === '23505') {
          const { data: retryRows, error: retryErr } = await supabase
            .from('submissions')
            .select('*')
            .eq('project_id', projectId)
            .eq('team_id', teamId)
            .limit(1);
            
          if (retryErr) throw retryErr;
          submission = retryRows[0];
        } else {
          throw insertErr;
        }
      } else {
        submission = newSub;
      }
    }
    
    return submission;
  },

  // Get all file versions for a submission
  async getFileVersions(submissionId) {
    const { data, error } = await supabase
      .from('file_versions')
      .select(`
        *,
        users:uploaded_by(name)
      `)
      .eq('submission_id', submissionId)
      .order('version_number', { ascending: false });
      
    if (error) throw error;
    return data;
  },

  // Upload a new file version
  async uploadFileVersion(submissionId, projectId, teamId, file, userId) {
    // Determine next version number
    const versions = await this.getFileVersions(submissionId);
    
    // Duplicate protection: prevent uploading same filename within last 30 seconds
    const latestVersion = versions[0];
    if (latestVersion && latestVersion.filename === file.name && latestVersion.uploaded_by === userId) {
      const timeDiff = Date.now() - new Date(latestVersion.created_at).getTime();
      if (timeDiff < 30000) {
        throw new Error('Duplicate upload detected. Please wait before uploading the same file again.');
      }
    }

    const nextVersion = versions.length > 0 ? versions[0].version_number + 1 : 1;
    
    // Filename Normalization: projectId/teamId/version_timestamp.zip
    const timestamp = Date.now();
    // Ensure we sanitize the original filename to avoid unsafe characters
    const safeOriginalName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const storagePath = `${projectId}/${teamId}/v${nextVersion}_${timestamp}_${safeOriginalName}`;
    
    // 1. Upload to Storage
    const storageData = await storageService.uploadFile(storagePath, file);
    
    // 2. Insert record into file_versions
    const { data: fileRec, error: dbErr } = await supabase
      .from('file_versions')
      .insert([{
        submission_id: submissionId,
        project_id: projectId, // keep backward compatibility
        uploaded_by: userId,
        filename: file.name,
        storage_path: storageData.path,
        version_number: nextVersion,
        change_summary: `Version ${nextVersion} Upload`
      }])
      .select()
      .single();
      
    // 3. Transaction Safety (Orphan Cleanup)
    if (dbErr) {
      // If DB insert fails, cleanup the storage object immediately
      await storageService.deleteFile(storageData.path).catch(console.error);
      throw dbErr;
    }
    
    return fileRec;
  },

  // Finalize submission
  async finalSubmit(submissionId) {
    const { data, error } = await supabase
      .from('submissions')
      .update({ status: 'SUBMITTED' })
      .eq('id', submissionId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // Faculty lock or evaluate
  async updateSubmissionStatus(submissionId, status) {
    const { data, error } = await supabase
      .from('submissions')
      .update({ status }) // e.g. GRADED, LOCKED
      .eq('id', submissionId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // Download URL delegated to storageService
  async getFileDownloadUrl(storagePath) {
    const exists = await storageService.fileExists(storagePath);
    if (!exists) {
      throw new Error('File not found in storage. It may have been deleted.');
    }
    return await storageService.getSignedUrl(storagePath, 60);
  },

  // Update submission notes
  async updateSubmissionNotes(submissionId, notes) {
    const { data, error } = await supabase
      .from('submissions')
      .update({ notes })
      .eq('id', submissionId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
};
