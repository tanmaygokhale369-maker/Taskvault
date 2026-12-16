import { RotateCcw, Search } from 'lucide-react';

export default function TaskFilters({
  search,
  status,
  priority,
  sort,
  onSearchChange,
  onStatusChange,
  onPriorityChange,
  onSortChange,
  onReset,
}) {
  const hasActiveFilters =
    search.trim() !== '' ||
    status !== 'all' ||
    priority !== 'all' ||
    sort !== 'dueDateAsc';

  return (
    <section className="filters-bar" aria-label="Search and filter tasks">
      <div className="search-field">
        <Search size={16} className="search-icon" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tasks by title or description..."
          aria-label="Search tasks"
        />
      </div>

      <div className="filter-controls">
        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="upcoming">Upcoming</option>
          <option value="overdue">Overdue</option>
          <option value="completed">Completed</option>
        </select>

        <select
          value={priority}
          onChange={(e) => onPriorityChange(e.target.value)}
          aria-label="Filter by priority"
        >
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>

        <select
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
          aria-label="Sort tasks"
        >
          <option value="dueDateAsc">Due Date (Earliest)</option>
          <option value="dueDateDesc">Due Date (Latest)</option>
          <option value="priorityDesc">Priority (High to Low)</option>
          <option value="newest">Recently Created</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onReset}
            title="Reset all filters"
          >
            <RotateCcw size={15} />
            <span>Reset</span>
          </button>
        )}
      </div>
    </section>
  );
}
