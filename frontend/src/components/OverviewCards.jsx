import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  ListTodo,
} from 'lucide-react';

const OVERVIEW_ITEMS = [
  {
    key: 'all',
    label: 'All Tasks',
    field: 'total',
    icon: ListTodo,
    tone: 'neutral',
  },
  {
    key: 'pending',
    label: 'Pending',
    field: 'pending',
    icon: Clock,
    tone: 'amber',
  },
  {
    key: 'upcoming',
    label: 'Upcoming',
    field: 'upcoming',
    icon: CalendarClock,
    tone: 'indigo',
  },
  {
    key: 'overdue',
    label: 'Overdue',
    field: 'overdue',
    icon: AlertTriangle,
    tone: 'red',
  },
  {
    key: 'completed',
    label: 'Completed',
    field: 'completed',
    icon: CheckCircle2,
    tone: 'green',
  },
];

export default function OverviewCards({ overview, activeStatus, onSelectStatus }) {
  return (
    <section className="overview-grid" aria-label="Task Overview">
      {OVERVIEW_ITEMS.map(({ key, label, field, icon: Icon, tone }) => {
        const count = overview?.[field] ?? 0;
        const isActive = activeStatus === key;

        return (
          <button
            key={key}
            type="button"
            className={`overview-card tone-${tone} ${isActive ? 'active' : ''}`}
            onClick={() => onSelectStatus(key)}
            aria-pressed={isActive}
          >
            <div className="overview-card-top">
              <span className="overview-label">{label}</span>
              <span className="overview-icon">
                <Icon size={18} />
              </span>
            </div>
            <div className="overview-count">{count}</div>
          </button>
        );
      })}
    </section>
  );
}
