import { Calendar, Check, Clock, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import { formatDueDate, formatTimestamp, getTaskStatus } from '../utils/dateUtils.js';

export default function TaskDetailModal({
  task,
  onClose,
  onEdit,
  onToggleComplete,
  onDelete,
  busy,
}) {
  if (!task) return null;

  const status = getTaskStatus(task);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="detail-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="detail-badges">
            <span className={`badge priority-${task.priority}`}>
              {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} Priority
            </span>
            <span className={`badge badge-status-${status}`}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="detail-body">
          <h2 id="detail-modal-title" className={task.completed ? 'line-through-muted' : ''}>
            {task.title}
          </h2>

          <div className="detail-section">
            <h4>Description</h4>
            <p className="detail-description">
              {task.description ? task.description : 'No description provided.'}
            </p>
          </div>

          <div className="detail-meta-grid">
            <div className="detail-meta-item">
              <Calendar size={16} />
              <div>
                <span className="meta-label">Due Date &amp; Time</span>
                <span className="meta-value">{formatDueDate(task.dueDate)}</span>
              </div>
            </div>
            <div className="detail-meta-item">
              <Clock size={16} />
              <div>
                <span className="meta-label">Created</span>
                <span className="meta-value">{formatTimestamp(task.createdAt)}</span>
              </div>
            </div>
            {task.completed && task.completedAt && (
              <div className="detail-meta-item">
                <Check size={16} />
                <div>
                  <span className="meta-label">Completed On</span>
                  <span className="meta-value">{formatTimestamp(task.completedAt)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer modal-footer-between">
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onDelete(task)}
          >
            <Trash2 size={15} />
            <span>Delete</span>
          </button>
          <div className="modal-footer-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onToggleComplete(task)}
              disabled={busy}
            >
              {task.completed ? <RotateCcw size={15} /> : <Check size={15} />}
              <span>{task.completed ? 'Reopen Task' : 'Mark Complete'}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onEdit(task)}
            >
              <Pencil size={15} />
              <span>Edit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
