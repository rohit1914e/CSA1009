import React from 'react';
import { submissionService } from '../../services/submissionService';
import { useToast } from '../../context/ToastContext';
import { Avatar } from '../common/UI';

export default function VersionHistory({ versions, onDownload }) {
  const { addToast } = useToast();

  if (!versions || versions.length === 0) {
    return (
      <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mb-6">
        <h3 className="font-bold text-xl mb-4 text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary">history</span>
          Version History
        </h3>
        <p className="text-sm text-outline-variant italic p-4 bg-surface-container rounded-lg">No versions uploaded yet. Start by uploading your first draft.</p>
      </div>
    );
  }

  const handleDownload = async (storagePath, filename) => {
    try {
      addToast('Preparing download...', 'info', 2000);
      const url = await submissionService.getFileDownloadUrl(storagePath);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'download.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      
      if (onDownload) onDownload();
    } catch (err) {
      console.error('Download error:', err);
      addToast('Failed to download file. It may have been deleted or expired.', 'error');
    }
  };

  return (
    <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mb-6">
      <h3 className="font-bold text-xl mb-6 text-on-surface flex items-center gap-2">
        <span className="material-symbols-outlined text-secondary">history</span>
        Version History
      </h3>
      <div className="relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-outline-variant/30 before:to-transparent">
        {versions.map((v, idx) => {
          const isLatest = idx === 0;
          return (
            <div key={v.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active mb-8 last:mb-0 animate-slide-up">
              
              {/* Timeline Dot */}
              <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-background shrink-0 z-10 shadow-sm
                ${isLatest ? 'bg-primary text-on-primary' : 'bg-surface-variant text-outline-variant group-hover:bg-secondary group-hover:text-on-secondary'} transition-colors duration-300`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isLatest ? 'commit' : 'history'}
                </span>
              </div>
              
              {/* Content Card */}
              <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-outline-variant/10 bg-surface-container-lowest shadow-sm group-hover:shadow-md transition-all group-hover:-translate-y-1">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`font-black tracking-tight ${isLatest ? 'text-primary' : 'text-on-surface'}`}>
                      v{v.version_number}.0
                    </span>
                    {isLatest && (
                      <span className="text-[9px] font-black bg-primary/20 text-primary px-2 py-0.5 rounded-full uppercase tracking-widest border border-primary/20">
                        Latest
                      </span>
                    )}
                  </div>
                  <button 
                    onClick={() => handleDownload(v.storage_path, v.filename)}
                    className="w-8 h-8 rounded-full bg-surface-container hover:bg-primary/20 text-primary flex items-center justify-center transition-colors"
                    title="Download this version"
                  >
                    <span className="material-symbols-outlined text-[18px]">download</span>
                  </button>
                </div>
                
                <p className="text-sm font-semibold text-on-surface truncate mb-3" title={v.filename}>
                  {v.filename}
                </p>
                
                <div className="flex items-center gap-2 text-xs text-outline-variant font-medium bg-surface-container/50 py-1.5 px-3 rounded-lg w-max">
                  <Avatar name={v.users?.name || 'Unknown'} size="sm" className="w-5 h-5 text-[10px]" />
                  <span>{v.users?.name || 'Unknown'}</span>
                  <span className="opacity-50">•</span>
                  <span>{new Date(v.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                </div>
              </div>
              
            </div>
          );
        })}
      </div>
    </div>
  );
}
