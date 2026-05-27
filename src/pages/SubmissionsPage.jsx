import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../utils/supabase';
import { useParams, Link } from 'react-router-dom';
import { submissionService } from '../services/submissionService';
import { useToast } from '../context/ToastContext';

export default function SubmissionsPage() {
  const { user } = useAuth();
  const { projectId } = useParams();
  const { addToast } = useToast();
  
  const [project, setProject] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubId, setSelectedSubId] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Evaluation state
  const [marks, setMarks] = useState({});
  const [feedback, setFeedback] = useState({});

  useEffect(() => {
    fetchData();
  }, [projectId]);

  const fetchData = async () => {
    try {
      const { data: pData } = await supabase.from('projects').select('*').eq('id', projectId).single();
      if (pData) setProject(pData);

      const { data: subsData } = await supabase.from('submissions').select('*').eq('project_id', projectId);
      
      if (subsData && subsData.length > 0) {
        const subIds = subsData.map(s => s.id);
        
        const { data: allFiles } = await supabase
          .from('file_versions')
          .select('*')
          .in('submission_id', subIds)
          .order('version_number', { ascending: false });
        
        const teamIds = subsData.map(s => s.team_id);
        const { data: teams } = await supabase.from('teams').select('*').in('id', teamIds);

        const { data: evals } = await supabase.from('evaluations').select('*').in('submission_id', subIds);

        const mappedSubs = subsData.map(sub => {
          const subFiles = allFiles?.filter(f => f.submission_id === sub.id) || [];
          return {
            ...sub,
            latestFile: subFiles[0],
            allFiles: subFiles,
            totalVersions: subFiles.length,
            team: teams?.find(t => t.id === sub.team_id),
            evaluation: evals?.find(e => e.submission_id === sub.id)
          };
        });
        
        setSubmissions(mappedSubs);
        if (mappedSubs.length > 0 && !selectedSubId) {
          setSelectedSubId(mappedSubs[0].id);
        }
      } else {
        setSubmissions([]);
        setSelectedSubId(null);
      }
    } catch (err) {
      addToast('Failed to load submissions data.', 'error');
    }
  };

  const handleEvaluate = async (submissionId) => {
    const mark = marks[submissionId];
    const feed = feedback[submissionId];
    if (!mark) {
      addToast('Please enter a grade.', 'error');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('evaluations').insert([
        { submission_id: submissionId, faculty_id: user.id, marks: parseInt(mark), feedback: feed }
      ]);
      if (error) throw error;
      
      // Update submission status
      await supabase.from('submissions').update({ status: 'GRADED' }).eq('id', submissionId);
      
      addToast('Evaluation saved successfully!', 'success');
      fetchData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (storagePath, filename) => {
    try {
      addToast('Preparing download...', 'info', 2000);
      const url = await submissionService.getFileDownloadUrl(storagePath);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'submission.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      addToast('Failed to securely download file.', 'error');
      console.error(err);
    }
  };

  const [teamToDelete, setTeamToDelete] = useState(null);

  const handleDeleteTeam = async () => {
    if (!teamToDelete) return;
    setLoading(true);
    try {
      // Manual cascade delete fallback for Team
      const teamId = teamToDelete.team_id;
      
      // 1. Delete Team Members
      await supabase.from('team_members').delete().eq('team_id', teamId);
      
      // 2. Delete Submissions, Evaluations, File Versions
      const { data: subs } = await supabase.from('submissions').select('id').eq('team_id', teamId);
      const sIds = subs?.map(s => s.id) || [];
      if (sIds.length > 0) {
        await supabase.from('evaluations').delete().in('submission_id', sIds);
        await supabase.from('file_versions').delete().in('submission_id', sIds);
        await supabase.from('submissions').delete().in('id', sIds);
      }
      
      // 3. Delete Team
      const { error } = await supabase.from('teams').delete().eq('id', teamId);
      if (error) throw error;
      
      addToast('Team deleted successfully.', 'success');
      setTeamToDelete(null);
      if (selectedSubId === teamToDelete.id) {
        setSelectedSubId(null);
      }
      fetchData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const selectedSub = submissions.find(s => s.id === selectedSubId);

  return (
    <div className="min-h-screen bg-background text-on-surface p-8 flex flex-col relative">
      <header className="mb-8 border-b border-outline-variant/20 pb-6 flex justify-between items-end">
        <div>
          {project?.course_id ? (
            <Link to={`/courses/${project.course_id}/projects`} className="text-secondary hover:text-primary mb-4 inline-flex items-center gap-2 font-semibold transition-colors">
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              Back to Projects
            </Link>
          ) : (
            <Link to="/faculty-dashboard" className="text-secondary hover:text-primary mb-4 inline-flex items-center gap-2 font-semibold transition-colors">
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              Back to Dashboard
            </Link>
          )}
        </div>
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-black text-primary uppercase tracking-tight">Review Center</h1>
            <p className="text-secondary font-medium mt-1 text-lg">{project?.title || 'Loading...'}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-outline-variant uppercase tracking-widest font-bold">Submissions</p>
            <p className="text-2xl font-mono text-on-surface font-bold">{submissions.length}</p>
          </div>
        </div>
      </header>
      
      {submissions.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-12 border-2 border-dashed border-outline-variant/20 rounded-2xl text-center">
          <div className="w-20 h-20 bg-surface-container rounded-full flex items-center justify-center mb-6 text-outline-variant">
            <span className="material-symbols-outlined text-4xl">inbox</span>
          </div>
          <h2 className="text-2xl font-bold text-on-surface mb-2">No Submissions Yet</h2>
          <p className="text-outline-variant">Teams have not uploaded any files for this project.</p>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 h-[calc(100vh-250px)] min-h-[600px]">
          
          {/* LEFT: Team List */}
          <div className="lg:col-span-4 flex flex-col glass-card rounded-xl border border-outline-variant/20 overflow-hidden h-full">
            <div className="p-4 border-b border-outline-variant/20 bg-surface-container-lowest/50 backdrop-blur-md">
              <h3 className="font-bold text-lg text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">groups</span>
                Teams
              </h3>
            </div>
            <div className="overflow-y-auto custom-scrollbar flex-1 p-3 space-y-2">
              {submissions.map(sub => (
                <div
                  key={sub.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedSubId(sub.id)}
                  className={`relative group w-full text-left p-4 rounded-lg border transition-all duration-200 cursor-pointer
                    ${selectedSubId === sub.id 
                      ? 'bg-primary/10 border-primary/50 shadow-md translate-x-1' 
                      : 'bg-surface-container-lowest border-outline-variant/10 hover:border-primary/30 hover:bg-surface-container-low'}`}
                >
                  <button 
                    onClick={(e) => { e.stopPropagation(); setTeamToDelete(sub); }}
                    className="absolute top-2 right-2 text-outline-variant hover:text-error opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-full bg-surface-container shadow-sm z-10"
                    title="Delete Team"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                  <div className="flex justify-between items-start mb-2 pr-6">
                    <h4 className={`font-bold truncate ${selectedSubId === sub.id ? 'text-primary' : 'text-on-surface'}`}>
                      {sub.team?.name || 'Unknown Team'}
                    </h4>
                    {sub.evaluation ? (
                      <span className="material-symbols-outlined text-success text-[18px]">verified</span>
                    ) : sub.status === 'SUBMITTED' ? (
                      <span className="w-2 h-2 rounded-full bg-primary mt-1"></span>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className={`px-2 py-0.5 rounded font-bold uppercase tracking-wider
                      ${sub.status === 'DRAFT' ? 'bg-surface-variant text-outline-variant' : 
                        sub.status === 'SUBMITTED' ? 'bg-primary/20 text-primary' : 
                        'bg-success/20 text-success'}`}>
                      {sub.status}
                    </span>
                    <span className="text-outline-variant font-mono">{sub.totalVersions} v</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: Detail View */}
          <div className="lg:col-span-8 flex flex-col gap-6 h-full overflow-y-auto custom-scrollbar pr-2">
            {selectedSub ? (
              <>
                <div className="glass-card p-6 rounded-xl border border-outline-variant/20 shadow-sm">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                    <div>
                      <h2 className="text-2xl font-black text-on-surface tracking-tight mb-1">{selectedSub.team?.name}</h2>
                      <p className="text-sm text-outline-variant flex items-center gap-2">
                        <span className="material-symbols-outlined text-[16px]">schedule</span>
                        Submitted: {selectedSub.submitted_at ? new Date(selectedSub.submitted_at).toLocaleString() : 'Not submitted'}
                      </p>
                    </div>
                    {selectedSub.latestFile && (
                      <button 
                        onClick={() => handleDownload(selectedSub.latestFile.storage_path, selectedSub.latestFile.filename)}
                        className="flex items-center gap-2 bg-primary text-on-primary hover:bg-primary-fixed-dim px-5 py-2.5 rounded-lg transition-all shadow-lg shadow-primary/20 font-bold"
                      >
                        <span className="material-symbols-outlined">download</span>
                        Download Latest ZIP
                      </button>
                    )}
                  </div>
                  
                  {selectedSub.latestFile && (
                    <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-lg p-4 flex items-center gap-4">
                      <div className="w-12 h-12 bg-primary/10 rounded flex items-center justify-center text-primary shrink-0">
                        <span className="material-symbols-outlined text-2xl">folder_zip</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-outline-variant uppercase tracking-widest font-bold mb-1">Current File</p>
                        <p className="font-semibold text-on-surface truncate">{selectedSub.latestFile.filename}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="inline-block bg-surface-container px-3 py-1 rounded text-xs font-mono font-bold text-secondary border border-outline-variant/10">
                          v{selectedSub.latestFile.version_number}.0
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-[300px]">
                  
                  {/* Evaluation Area */}
                  <div className="glass-card p-6 rounded-xl border border-outline-variant/20 flex flex-col">
                    <h3 className="font-bold text-lg text-on-surface mb-4 flex items-center gap-2">
                      <span className="material-symbols-outlined text-tertiary">grading</span>
                      Evaluation
                    </h3>
                    
                    {selectedSub.evaluation ? (
                      <div className="flex-1 flex flex-col justify-center">
                        <div className="text-center mb-6">
                          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full border-4 border-success/20 bg-success/10 text-success mb-4 relative">
                            <span className="text-3xl font-black">{selectedSub.evaluation.marks}</span>
                            <span className="absolute bottom-2 text-[10px] font-bold uppercase tracking-widest">Score</span>
                          </div>
                          <p className="text-sm font-bold text-success uppercase tracking-wider flex items-center justify-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">verified</span>
                            Grading Complete
                          </p>
                        </div>
                        <div className="bg-surface-container-lowest p-4 rounded-lg border border-outline-variant/10 flex-1">
                          <p className="text-xs text-outline-variant uppercase tracking-widest font-bold mb-2">Feedback</p>
                          <p className="text-sm text-on-surface whitespace-pre-wrap">{selectedSub.evaluation.feedback || 'No written feedback provided.'}</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col gap-4">
                        {selectedSub.status !== 'SUBMITTED' && (
                          <div className="p-3 bg-tertiary/10 border border-tertiary/20 text-tertiary text-sm rounded-lg flex items-start gap-2">
                            <span className="material-symbols-outlined text-[18px]">info</span>
                            <p>This submission is currently in <strong>{selectedSub.status}</strong> state. You can evaluate it, but the team may still be working.</p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-bold uppercase tracking-widest text-outline-variant mb-2 block">Grade (0-100)</label>
                          <input 
                            type="number" 
                            min="0" max="100"
                            placeholder="e.g. 95" 
                            value={marks[selectedSub.id] || ''}
                            onChange={(e) => setMarks({...marks, [selectedSub.id]: e.target.value})}
                            className="w-full bg-surface-container border border-outline-variant/20 rounded-lg px-4 py-3 text-lg font-bold text-primary focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                          />
                        </div>
                        <div className="flex-1 flex flex-col">
                          <label className="text-xs font-bold uppercase tracking-widest text-outline-variant mb-2 block">Feedback (Optional)</label>
                          <textarea 
                            placeholder="Provide constructive feedback..." 
                            value={feedback[selectedSub.id] || ''}
                            onChange={(e) => setFeedback({...feedback, [selectedSub.id]: e.target.value})}
                            className="w-full flex-1 bg-surface-container border border-outline-variant/20 rounded-lg px-4 py-3 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all resize-none min-h-[120px]"
                          />
                        </div>
                        <button 
                          disabled={loading}
                          onClick={() => handleEvaluate(selectedSub.id)}
                          className="w-full py-3 bg-tertiary text-on-tertiary font-bold rounded-lg hover:bg-tertiary-fixed-dim transition-colors disabled:opacity-50 mt-auto"
                        >
                          {loading ? 'Saving...' : 'Submit Final Grade'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* History List */}
                  <div className="glass-card p-6 rounded-xl border border-outline-variant/20 flex flex-col">
                    <h3 className="font-bold text-lg text-on-surface mb-4 flex items-center gap-2">
                      <span className="material-symbols-outlined text-secondary">history</span>
                      File History
                    </h3>
                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 space-y-3">
                      {selectedSub.allFiles?.length > 0 ? (
                        selectedSub.allFiles.map(file => (
                          <div key={file.id} className="p-3 bg-surface-container-lowest border border-outline-variant/10 rounded-lg flex justify-between items-center group">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-on-surface truncate pr-2">{file.filename}</p>
                              <p className="text-[10px] text-outline-variant mt-1">
                                {new Date(file.created_at).toLocaleString()}
                              </p>
                            </div>
                            <button
                              onClick={() => handleDownload(file.storage_path, file.filename)}
                              className="w-8 h-8 rounded-full bg-surface-container text-secondary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all hover:bg-secondary hover:text-on-secondary shrink-0"
                              title="Download version"
                            >
                              <span className="material-symbols-outlined text-[16px]">download</span>
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-outline-variant italic">No files uploaded.</p>
                      )}
                    </div>
                  </div>

                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Delete Team Modal */}
      {teamToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-slide-up" style={{ animationDuration: '0.2s' }}>
          <div className="bg-surface-container-lowest border border-error/30 rounded-2xl p-8 max-w-md w-full shadow-2xl shadow-error/10 relative">
            <div className="w-16 h-16 bg-error-container text-error rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="material-symbols-outlined text-3xl">warning</span>
            </div>
            <h3 className="text-2xl font-black text-on-surface text-center mb-2">Delete Team?</h3>
            <p className="text-secondary text-center mb-8">
              Are you sure you want to delete <span className="font-bold text-on-surface">"{teamToDelete.team?.name}"</span>? This will permanently erase their submission, all file versions, and their evaluations. This action cannot be undone.
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => setTeamToDelete(null)}
                disabled={loading}
                className="flex-1 py-3 px-4 bg-surface-container hover:bg-surface-bright text-on-surface font-bold rounded-xl transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button 
                onClick={handleDeleteTeam}
                disabled={loading}
                className="flex-1 py-3 px-4 bg-error text-on-error hover:bg-error/90 font-bold rounded-xl transition-colors flex justify-center items-center gap-2 disabled:opacity-50"
              >
                {loading ? <span className="material-symbols-outlined animate-spin text-[18px]">refresh</span> : 'Delete Team'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
