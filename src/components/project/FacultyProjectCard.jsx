import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { projectService } from '../../services/projectService';
import { useToast } from '../../context/ToastContext';
import ConfirmDeleteModal from '../common/ConfirmDeleteModal';

const STATUS_CONFIG = {
  DRAFT:     { color: 'bg-surface-variant text-outline-variant border-outline-variant/30', icon: 'edit_note', label: 'Draft' },
  OPEN:      { color: 'bg-primary/10 text-primary border-primary/30', icon: 'lock_open', label: 'Open' },
  REVIEWING: { color: 'bg-tertiary/10 text-tertiary border-tertiary/30', icon: 'rate_review', label: 'Reviewing' },
  CLOSED:    { color: 'bg-error-container/20 text-error border-error/30', icon: 'lock', label: 'Closed' },
  ARCHIVED:  { color: 'bg-surface-variant/50 text-outline-variant/60 border-outline-variant/20', icon: 'archive', label: 'Archived' },
};

const TRANSITIONS = {
  DRAFT:     [{ to: 'OPEN', label: 'Publish', icon: 'publish', style: 'bg-primary text-on-primary hover:bg-primary-fixed-dim' }],
  OPEN:      [
    { to: 'REVIEWING', label: 'Start Review', icon: 'rate_review', style: 'bg-tertiary text-on-tertiary hover:bg-tertiary-fixed-dim' },
    { to: 'CLOSED', label: 'Close', icon: 'lock', style: 'bg-error/80 text-on-error hover:bg-error' },
  ],
  REVIEWING: [
    { to: 'OPEN', label: 'Reopen', icon: 'lock_open', style: 'bg-primary text-on-primary hover:bg-primary-fixed-dim' },
    { to: 'CLOSED', label: 'Close', icon: 'lock', style: 'bg-error/80 text-on-error hover:bg-error' },
  ],
  CLOSED:    [
    { to: 'OPEN', label: 'Reopen', icon: 'lock_open', style: 'bg-primary text-on-primary hover:bg-primary-fixed-dim' },
    { to: 'ARCHIVED', label: 'Archive', icon: 'archive', style: 'bg-surface-variant text-on-surface hover:bg-surface-bright' },
  ],
  ARCHIVED:  [{ to: 'CLOSED', label: 'Unarchive', icon: 'unarchive', style: 'bg-surface-variant text-on-surface hover:bg-surface-bright' }],
};

export default function FacultyProjectCard({ project, onStatusChange, onDelete }) {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  
  const isOverdue = project.due_date && new Date(project.due_date) < new Date();
  const config = STATUS_CONFIG[project.status] || STATUS_CONFIG.OPEN;
  const transitions = TRANSITIONS[project.status] || [];

  const handleTransition = async (newStatus) => {
    setLoading(true);
    try {
      await projectService.updateProjectStatus(project.id, newStatus);
      addToast(`Project status changed to ${newStatus}`, 'success');
      if (onStatusChange) onStatusChange();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
      setShowActions(false);
    }
  };

  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      await projectService.deleteProject(project.id);
      addToast('Project deleted permanently', 'success');
      setShowDelete(false);
      if (onDelete) onDelete();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <>
      <div className="p-6 bg-surface-container-lowest border border-outline-variant/10 rounded-xl flex flex-col gap-4 shadow-sm hover:border-primary/30 transition-all group relative">
        <div className="flex flex-col md:flex-row justify-between items-start gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <h3 className="font-bold text-xl text-primary">{project.title}</h3>
              <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded border flex items-center gap-1 ${config.color}`}>
                <span className="material-symbols-outlined text-[12px]">{config.icon}</span>
                {config.label}
              </span>
            </div>
            
            {project.description && (
              <div className="text-sm text-on-surface/80 prose prose-sm max-w-none mb-3 line-clamp-2">
                <ReactMarkdown>{project.description}</ReactMarkdown>
              </div>
            )}

            <div className="flex flex-wrap gap-4 text-xs font-semibold text-outline-variant">
              <p className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">calendar_today</span>
                Created: {new Date(project.created_at).toLocaleDateString()}
              </p>
              {project.due_date && (
                <p className={`flex items-center gap-1 ${isOverdue ? 'text-error animate-pulse' : 'text-tertiary'}`}>
                  <span className="material-symbols-outlined text-[14px]">schedule</span>
                  Due: {new Date(project.due_date).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
          
          <div className="shrink-0 flex flex-col gap-2 items-end">
            {/* Primary Action */}
            <Link 
              to={`/projects/${project.id}/submissions`} 
              className="py-2.5 px-5 bg-surface-container-highest text-primary rounded-lg hover:bg-primary-container/20 font-bold text-sm transition-colors flex items-center gap-2"
            >
              Review Submissions
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </Link>
            
            {/* Lifecycle Actions Toggle */}
            <button 
              onClick={() => setShowActions(!showActions)}
              className="py-1.5 px-3 text-xs font-semibold text-outline-variant hover:text-primary transition-colors flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[14px]">settings</span>
              {showActions ? 'Hide Actions' : 'Manage'}
            </button>
          </div>
        </div>

        {/* Lifecycle Actions Panel */}
        {showActions && (
          <div className="border-t border-outline-variant/10 pt-4 animate-slide-up flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-outline-variant mr-2">Status:</span>
            {transitions.map(t => (
              <button
                key={t.to}
                onClick={() => handleTransition(t.to)}
                disabled={loading}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-50 ${t.style}`}
              >
                <span className="material-symbols-outlined text-[14px]">{t.icon}</span>
                {t.label}
              </button>
            ))}
            <div className="flex-1"></div>
            <button 
              onClick={() => setShowDelete(true)}
              className="py-1.5 px-3 rounded-lg text-xs font-bold text-error hover:bg-error/10 transition-colors flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[14px]">delete</span>
              Delete Project
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation */}
      {showDelete && (
        <ConfirmDeleteModal
          title={`Delete "${project.title}"?`}
          description="This will permanently remove the project and all associated data."
          warnings={[
            'All team submissions will be deleted',
            'All uploaded file versions will be lost',
            'All activity history will be erased',
            'This action cannot be undone'
          ]}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
          loading={deleteLoading}
        />
      )}
    </>
  );
}
