import React, { useRef, useState } from 'react';
import { useUpload } from '../../hooks/useUpload';

export default function SubmissionUploadArea({ submissionId, projectId, teamId, userId, onUploadSuccess, isLocked }) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const { uploadState, progress, error, uploadFile, cancelUpload, retryUpload, hasLastFile } = useUpload(submissionId, projectId, teamId, userId);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    uploadFile(file, () => {
      if (onUploadSuccess) onUploadSuccess();
    });
    
    // Clear input
    e.target.value = null;
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isLocked) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isLocked) return;
    
    const file = e.dataTransfer.files[0];
    if (file) {
      uploadFile(file, () => {
        if (onUploadSuccess) onUploadSuccess();
      });
    }
  };

  return (
    <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mb-6">
      <h3 className="font-bold text-xl mb-4 text-on-surface flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">cloud_upload</span>
        Upload Work
      </h3>
      
      {isLocked ? (
        <div className="p-4 bg-error-container/20 border border-error/30 text-error rounded-xl flex items-center gap-3">
          <span className="material-symbols-outlined text-2xl">lock</span>
          <div>
            <p className="font-bold">Submissions Locked</p>
            <p className="text-sm opacity-80">This project cannot accept new uploads at this time.</p>
          </div>
        </div>
      ) : (
        <div 
          className={`border-2 border-dashed rounded-xl p-10 text-center transition-all duration-300 relative overflow-hidden group
            ${uploadState === 'uploading' ? 'border-primary bg-primary/5' : 
              uploadState === 'success' ? 'border-success bg-success/5' : 
              uploadState === 'cancelled' ? 'border-outline-variant bg-surface-variant' :
              error ? 'border-error bg-error/5' : 
              isDragging ? 'border-primary bg-primary/10 scale-[1.02] shadow-lg shadow-primary/10' : 'border-outline-variant hover:border-primary/50 hover:bg-surface-variant'}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept=".zip" 
            onChange={handleFileSelect} 
            disabled={uploadState === 'uploading'}
          />
          
          <div className={`transition-transform duration-300 ${isDragging ? '-translate-y-2' : ''}`}>
            <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-4 transition-colors
              ${uploadState === 'uploading' ? 'bg-primary/20 text-primary animate-pulse' : 
                uploadState === 'success' ? 'bg-success/20 text-success' : 
                error ? 'bg-error/20 text-error' : 
                isDragging ? 'bg-primary text-on-primary shadow-lg shadow-primary/30 scale-110' : 'bg-surface-container-highest text-primary group-hover:bg-primary/10'}`}
            >
              <span className="material-symbols-outlined text-4xl">
                {uploadState === 'success' ? 'check_circle' : 
                 uploadState === 'cancelled' ? 'cancel' :
                 error ? 'error' : 
                 isDragging ? 'download' : 'cloud_upload'}
              </span>
            </div>
            
            <div className="text-on-surface mb-6">
              <p className="font-bold text-lg">{isDragging ? 'Drop file to upload' : 'Drag & Drop your .zip file'}</p>
              <p className="text-sm text-outline-variant mt-1">or click to browse (Max 10MB)</p>
            </div>
            
            {error && <p className="text-sm text-error bg-error/10 py-2 px-4 rounded-lg inline-block mb-4 font-semibold">{error}</p>}
            
            {uploadState === 'uploading' ? (
              <div className="max-w-xs mx-auto">
                <div className="flex justify-between text-xs font-bold text-primary mb-2">
                  <span>Uploading...</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="w-full bg-surface-variant rounded-full h-2 overflow-hidden">
                  <div 
                    className="bg-primary h-full rounded-full transition-all duration-300 relative" 
                    style={{ width: `${progress}%` }}
                  >
                    <div className="absolute top-0 left-0 bottom-0 right-0 overflow-hidden rounded-full">
                      <div className="w-full h-full bg-white/20 animate-slide-up" style={{ animationDuration: '1s', animationIterationCount: 'infinite' }}></div>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={cancelUpload}
                  className="mt-4 text-xs font-bold text-error hover:underline transition-all"
                >
                  Cancel Upload
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <button 
                  onClick={() => fileInputRef.current.click()}
                  className="py-2.5 px-8 bg-surface-container-highest text-primary font-bold rounded-lg hover:bg-primary hover:text-on-primary transition-colors hover:shadow-lg hover:shadow-primary/20"
                >
                  Browse Files
                </button>
                {(error || uploadState === 'cancelled') && hasLastFile && (
                  <button 
                    onClick={() => retryUpload(() => { if (onUploadSuccess) onUploadSuccess(); })}
                    className="text-xs font-bold text-outline-variant hover:text-primary transition-colors flex items-center gap-1 mt-2"
                  >
                    <span className="material-symbols-outlined text-[14px]">refresh</span>
                    Retry Last Upload
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
