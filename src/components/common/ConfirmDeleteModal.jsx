import React, { useState } from 'react';

export default function ConfirmDeleteModal({ title, description, warnings = [], onConfirm, onCancel, loading = false }) {
  const [confirmText, setConfirmText] = useState('');
  const isConfirmed = confirmText === 'DELETE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-slide-up" style={{ animationDuration: '0.2s' }}>
      <div className="bg-surface-container-lowest border border-error/30 rounded-2xl p-8 max-w-md w-full shadow-2xl shadow-error/10 relative">
        <button 
          onClick={onCancel} 
          disabled={loading}
          className="absolute top-4 right-4 text-outline-variant hover:text-error transition-colors disabled:opacity-50"
        >
          <span className="material-symbols-outlined">close</span>
        </button>

        <div className="w-16 h-16 bg-error-container text-error rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="material-symbols-outlined text-3xl">warning</span>
        </div>
        
        <h3 className="text-2xl font-black text-on-surface text-center mb-2">{title}</h3>
        <p className="text-secondary text-center mb-4 text-sm">{description}</p>

        {warnings.length > 0 && (
          <div className="space-y-2 mb-6">
            {warnings.map((warning, idx) => (
              <div key={idx} className="flex items-start gap-2 p-3 bg-error-container/10 border border-error/15 rounded-lg">
                <span className="material-symbols-outlined text-error text-[16px] mt-0.5 shrink-0">error</span>
                <p className="text-xs text-error/90 font-medium">{warning}</p>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3 mb-6">
          <label className="text-xs font-bold uppercase tracking-widest text-outline-variant ml-1">
            Type <span className="text-error font-black">DELETE</span> to confirm
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="DELETE"
            className="w-full bg-surface-container-lowest/50 border border-error/20 rounded-lg py-3 px-4 text-on-surface placeholder:text-outline/30 focus:outline-none focus:ring-2 focus:ring-error/30 focus:border-error transition-all font-mono text-center text-lg tracking-widest"
            autoFocus
          />
        </div>

        <div className="flex gap-3">
          <button 
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-3 px-4 bg-surface-container hover:bg-surface-bright text-on-surface font-bold rounded-xl transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button 
            onClick={onConfirm}
            disabled={!isConfirmed || loading}
            className="flex-1 py-3 px-4 bg-error text-on-error hover:bg-error/90 font-bold rounded-xl transition-colors flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
            ) : (
              <span className="material-symbols-outlined text-[18px]">delete_forever</span>
            )}
            {loading ? 'Deleting...' : 'Delete Permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}
