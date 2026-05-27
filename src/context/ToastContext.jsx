import React, { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 pointer-events-none">
        {toasts.map(toast => (
          <div 
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-4 px-4 py-3 rounded-lg shadow-xl backdrop-blur-md border animate-slide-up
              ${toast.type === 'error' ? 'bg-error-container/90 border-error/50 text-on-error-container' : 
                toast.type === 'success' ? 'bg-primary-container/90 border-primary/50 text-on-primary-container' : 
                'bg-surface-variant/90 border-outline-variant/50 text-on-surface'}`}
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-xl">
                {toast.type === 'error' ? 'error' : toast.type === 'success' ? 'check_circle' : 'info'}
              </span>
              <p className="text-sm font-medium">{toast.message}</p>
            </div>
            <button 
              onClick={() => removeToast(toast.id)}
              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-black/10 transition-colors"
            >
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};
