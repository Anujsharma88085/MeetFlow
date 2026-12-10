const TONES = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  blue: 'bg-sky-50 text-sky-700 border-sky-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export function Badge({ children, tone = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border ${TONES[tone] || TONES.slate} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    UPLOADED: { label: 'Uploaded', tone: 'slate' },
    PROCESSING: { label: 'Processing', tone: 'blue' },
    COMPLETED: { label: 'Completed', tone: 'emerald' },
    FAILED: { label: 'Failed', tone: 'rose' },
    TODO: { label: 'To Do', tone: 'slate' },
    IN_PROGRESS: { label: 'In Progress', tone: 'blue' },
    PENDING_REVIEW: { label: 'Pending Review', tone: 'amber' },
    CONFIRMED: { label: 'Confirmed', tone: 'emerald' },
    REJECTED: { label: 'Rejected', tone: 'rose' },
  };
  const cfg = map[status] || { label: status, tone: 'slate' };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function PriorityBadge({ priority }) {
  const map = {
    HIGH: { label: 'High', tone: 'rose' },
    MEDIUM: { label: 'Medium', tone: 'amber' },
    LOW: { label: 'Low', tone: 'slate' },
  };
  const cfg = map[priority] || { label: priority || 'Medium', tone: 'slate' };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}
