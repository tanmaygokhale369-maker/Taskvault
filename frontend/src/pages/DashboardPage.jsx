import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Plus } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Navbar from '../components/Navbar.jsx';
import OverviewCards from '../components/OverviewCards.jsx';
import TaskFilters from '../components/TaskFilters.jsx';
import TaskCard from '../components/TaskCard.jsx';
import TaskFormModal from '../components/TaskFormModal.jsx';
import TaskDetailModal from '../components/TaskDetailModal.jsx';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal.jsx';

export default function DashboardPage() {
  const { user } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [overview, setOverview] = useState({
    total: 0,
    pending: 0,
    completed: 0,
    overdue: 0,
    upcoming: 0,
  });

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [sort, setSort] = useState('dueDateAsc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [viewingTask, setViewingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchTasks = useCallback(async () => {
    setError('');
    try {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (status !== 'all') params.set('status', status);
      if (priority !== 'all') params.set('priority', priority);
      if (sort) params.set('sort', sort);

      const data = await apiRequest(`/tasks?${params.toString()}`);
      setTasks(data.tasks || []);
      if (data.overview) {
        setOverview(data.overview);
      }
    } catch (err) {
      setError(err.message || 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, priority, sort]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleOpenCreate = () => {
    setEditingTask(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (task) => {
    setViewingTask(null);
    setEditingTask(task);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editingTask) {
        await apiRequest(`/tasks/${editingTask._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setFormOpen(false);
      setEditingTask(null);
      await fetchTasks();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComplete = async (task) => {
    setBusyId(task._id);
    setError('');
    try {
      const data = await apiRequest(`/tasks/${task._id}/toggle`, {
        method: 'PATCH',
      });
      if (viewingTask && viewingTask._id === task._id) {
        setViewingTask(data.task);
      }
      await fetchTasks();
    } catch (err) {
      setError(err.message || 'Could not update task status');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/tasks/${deletingTask._id}`, {
        method: 'DELETE',
      });
      if (viewingTask && viewingTask._id === deletingTask._id) {
        setViewingTask(null);
      }
      setDeletingTask(null);
      await fetchTasks();
    } catch (err) {
      setError(err.message || 'Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatus('all');
    setPriority('all');
    setSort('dueDateAsc');
  };

  const hasFilters =
    search.trim() !== '' || status !== 'all' || priority !== 'all' || sort !== 'dueDateAsc';

  return (
    <div className="app-shell">
      <Navbar />

      <main className="page-container">
        <div className="page-header">
          <div>
            <h1>Hello, {user?.name?.split(' ')[0] || 'there'}</h1>
            <p className="page-subtitle">
              Manage your personal tasks, deadlines, and priorities.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={18} />
            <span>New Task</span>
          </button>
        </div>

        <OverviewCards
          overview={overview}
          activeStatus={status}
          onSelectStatus={setStatus}
        />

        <TaskFilters
          search={search}
          status={status}
          priority={priority}
          sort={sort}
          onSearchChange={setSearch}
          onStatusChange={setStatus}
          onPriorityChange={setPriority}
          onSortChange={setSort}
          onReset={handleResetFilters}
        />

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="empty-state">
            <div className="spinner" />
            <p>Loading your tasks...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <ClipboardList size={34} />
            </div>
            <h3>{hasFilters ? 'No matching tasks found' : 'Your task list is empty'}</h3>
            <p>
              {hasFilters
                ? 'Try adjusting your search query or clearing your active filters.'
                : 'Create your first personal task with a priority and due date/time.'}
            </p>
            {hasFilters ? (
              <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
                Clear Filters
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
                <Plus size={16} />
                <span>Create First Task</span>
              </button>
            )}
          </div>
        ) : (
          <div className="task-list">
            {tasks.map((task) => (
              <TaskCard
                key={task._id}
                task={task}
                busyId={busyId}
                onToggleComplete={handleToggleComplete}
                onView={setViewingTask}
                onEdit={handleOpenEdit}
                onDelete={setDeletingTask}
              />
            ))}
          </div>
        )}
      </main>

      <TaskFormModal
        isOpen={formOpen}
        initialTask={editingTask}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleFormSubmit}
        submitting={submitting}
      />

      <TaskDetailModal
        task={viewingTask}
        onClose={() => setViewingTask(null)}
        onEdit={handleOpenEdit}
        onToggleComplete={handleToggleComplete}
        onDelete={(task) => {
          setViewingTask(null);
          setDeletingTask(task);
        }}
        busy={busyId === viewingTask?._id}
      />

      <ConfirmDeleteModal
        task={deletingTask}
        onCancel={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
        deleting={deleting}
      />
    </div>
  );
}
