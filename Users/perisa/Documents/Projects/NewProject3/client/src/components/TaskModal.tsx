import { useState, useEffect, useRef, FormEvent } from 'react';
import { Task } from '../types';
import styles from './TaskModal.module.css';

interface TaskModalProps {
  mode: 'create' | 'edit' | 'view';
  task?: Task;
  onClose: () => void;
  onSave: (data: { title: string; description: string }) => Promise<void>;
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

const STATUS_LABELS: Record<string, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

export default function TaskModal({ mode: initialMode, task, onClose, onSave }: TaskModalProps) {
  const [mode, setMode] = useState(initialMode);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const firstFocusableRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Focus the title input on open (for create/edit) or close button (for view)
    if (mode !== 'view' && titleRef.current) {
      titleRef.current.focus();
    } else if (firstFocusableRef.current) {
      firstFocusableRef.current.focus();
    }
  }, [mode]);

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    if (!title.trim()) {
      newErrors.title = 'Title is required';
    } else if (title.trim().length > 200) {
      newErrors.title = 'Title must be 200 characters or less';
    }
    if (description.length > 2000) {
      newErrors.description = 'Description must be 2000 characters or less';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setApiError(null);
    if (!validate()) return;

    setLoading(true);
    try {
      await onSave({ title: title.trim(), description });
      onClose();
    } catch {
      setApiError('Failed to save task. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      onClose();
    }
  }

  const isEditing = mode === 'edit' || mode === 'create';

  return (
    <div
      className="modal-overlay"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'create' ? 'Create task' : mode === 'edit' ? 'Edit task' : 'Task details'
      }
    >
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            {mode === 'create' ? 'New Task' : mode === 'edit' ? 'Edit Task' : 'Task Details'}
          </h2>
          <button
            ref={firstFocusableRef}
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {mode === 'view' && task ? (
          <div className={styles.viewContent}>
            <div className={styles.viewField}>
              <span className={styles.viewLabel}>Status</span>
              <span className={`${styles.statusBadge} ${styles[`status_${task.status}`]}`}>
                {STATUS_LABELS[task.status] ?? task.status}
              </span>
            </div>

            <div className={styles.viewField}>
              <span className={styles.viewLabel}>Title</span>
              <p className={styles.viewTitle}>{task.title}</p>
            </div>

            {task.description && (
              <div className={styles.viewField}>
                <span className={styles.viewLabel}>Description</span>
                <p className={styles.viewDescription}>{task.description}</p>
              </div>
            )}

            <div className={styles.viewMeta}>
              <div className={styles.viewMetaItem}>
                <span className={styles.viewLabel}>Created by</span>
                <span>{task.creator_username}</span>
              </div>
              <div className={styles.viewMetaItem}>
                <span className={styles.viewLabel}>Created</span>
                <span>{formatDate(task.created_at)}</span>
              </div>
              <div className={styles.viewMetaItem}>
                <span className={styles.viewLabel}>Updated</span>
                <span>{formatDate(task.updated_at)}</span>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
              <button className="btn btn-primary" onClick={() => setMode('edit')}>
                Edit
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {apiError && <div className={styles.alertError}>{apiError}</div>}

            <div className="form-group">
              <label htmlFor="task-title">
                Title <span aria-hidden="true">*</span>
              </label>
              <input
                id="task-title"
                ref={titleRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Task title"
                maxLength={200}
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? 'title-error' : undefined}
              />
              {errors.title && (
                <span id="title-error" className="error-text" role="alert">
                  {errors.title}
                </span>
              )}
              <span className={styles.charCount}>{title.length}/200</span>
            </div>

            <div className="form-group">
              <label htmlFor="task-description">Description</label>
              <textarea
                id="task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description…"
                rows={4}
                maxLength={2000}
                aria-invalid={!!errors.description}
                aria-describedby={errors.description ? 'description-error' : undefined}
              />
              {errors.description && (
                <span id="description-error" className="error-text" role="alert">
                  {errors.description}
                </span>
              )}
              <span className={styles.charCount}>{description.length}/2000</span>
            </div>

            <div className={styles.modalFooter}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading
                  ? isEditing && mode === 'edit'
                    ? 'Saving…'
                    : 'Creating…'
                  : mode === 'edit'
                    ? 'Save changes'
                    : 'Create task'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
