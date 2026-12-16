import {
  Calendar,
  Check,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatDueDate, getTaskStatus } from '../utils/dateUtils.js';

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_LABELS = {
  completed: 'Completed',
  overdue: 'Overdue',
  upcoming: 'Upcoming',
};

export default function TaskCard({
  task,
  onToggleComplete,
  onView,
  onEdit,
  onDelete,
  busyId,
}) {
  const status = getTaskStatus(task);
  const isBusy = busyId === task._id;

  return (
    <article className={`task-card ${task.completed ? 'is-completed' : ''} status-${status}`}>
      <div className="task-card-main">
        <button
          type="button"
          className={`task-checkbox ${task.completed ? 'checked' : ''}`}
          onClick={() => onToggleComplete(task)}
          disabled={isBusy}
          aria-label={task.completed ? `Reopen "${task.title}"` : `Mark "${task.title}" complete`}
          title={task.completed ? 'Reopen task' : 'Mark as complete'}
        >
          {task.completed && <Check size={14} strokeWidth={3} />}
        </button>

        <div className="task-content">
          <div className="task-title-row">
            <h3 className="task-title" onClick={() => onView(task)}>
              {task.title}
            </h3>
            <div className="task-badges">
              <span className={`badge priority-${task.priority}`}>
                {PRIORITY_LABELS[task.priority] || task.priority}
              </span>
              <span className={`badge badge-status-${status}`}>
                {STATUS_LABELS[status]}
              </span>
            </div>
          </div>

          {task.description && (
            <p className="task-desc">{task.description}</p>
          )}

          <div className="task-meta">
            <span className={`due-meta ${status === 'overdue' ? 'text-danger' : ''}`}>
              <Calendar size={14} />
              <span>Due {formatDueDate(task.dueDate)}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="task-actions">
        <button
          type="button"
          className="btn-icon"
          onClick={() => onView(task)}
          title="View details"
          aria-label={`View ${task.title}`}
        >
          <Eye size={16} />
        </button>
        <button
          type="button"
          className="btn-icon"
          onClick={() => onToggleComplete(task)}
          disabled={isBusy}
          title={task.completed ? 'Reopen task' : 'Mark complete'}
          aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`}
        >
          {task.completed ? <RotateCcw size={16} /> : <Check size={16} />}
        </button>
        <button
          type="button"
          className="btn-icon"
          onClick={() => onEdit(task)}
          title="Edit task"
          aria-label={`Edit ${task.title}`}
        >
          <Pencil size={16} />
        </button>
        <button
          type="button"
          className="btn-icon btn-icon-danger"
          onClick={() => onDelete(task)}
          title="Delete task"
          aria-label={`Delete ${task.title}`}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}
