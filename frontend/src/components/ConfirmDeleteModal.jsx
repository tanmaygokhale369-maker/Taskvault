import { AlertTriangle, X } from 'lucide-react';

export default function ConfirmDeleteModal({ task, onCancel, onConfirm, deleting }) {
  if (!task) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <h2 id="delete-modal-title" className="danger-heading">
            <AlertTriangle size={18} />
            <span>Delete Task</span>
          </h2>
          <button type="button" className="btn-icon" onClick={onCancel} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p>
            Are you sure you want to permanently delete{' '}
            <strong>&ldquo;{task.title}&rdquo;</strong>? This action cannot be undone.
          </p>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete Task'}
          </button>
        </div>
      </div>
    </div>
  );
}
