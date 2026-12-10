import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  ListTodo,
  Mic,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge, PriorityBadge, StatusBadge } from '../components/common/Badge';
import { EmptyState, ErrorState, LoadingSpinner } from '../components/common/StateViews';
import { formatDate, formatDuration } from '../utils/formatters';

const STATUS_COLORS = ['#94a3b8', '#0ea5e9', '#10b981'];
const PRIORITY_COLORS = ['#f43f5e', '#f59e0b', '#94a3b8'];

export default function DashboardPage() {
  const { workspace, isOwner } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [recentMeetings, setRecentMeetings] = useState([]);
  const [upcomingTasks, setUpcomingTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, meetingsRes, tasksRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/recent-meetings'),
        api.get('/dashboard/upcoming-tasks'),
      ]);
      setStats(statsRes.data.data);
      setRecentMeetings(meetingsRes.data.data.meetings || []);
      setUpcomingTasks(tasksRes.data.data.tasks || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingSpinner label="Loading workspace dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const counts = stats?.counts || {};
  const charts = stats?.charts || {};

  const statCards = [
    {
      title: 'Total Meetings',
      value: counts.totalMeetings ?? 0,
      desc: 'Recorded & analyzed in workspace',
      icon: Mic,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Total Tasks',
      value: counts.totalTasks ?? 0,
      desc: 'Confirmed workspace action items',
      icon: ClipboardList,
      tone: 'bg-slate-100 text-slate-700',
    },
    {
      title: 'Pending Tasks',
      value: counts.pendingTasks ?? 0,
      desc: `${counts.todoTasks ?? 0} to do · ${counts.inProgressTasks ?? 0} in progress`,
      icon: ListTodo,
      tone: 'bg-sky-50 text-sky-700',
    },
    {
      title: 'Completed Tasks',
      value: counts.completedTasks ?? 0,
      desc: 'Finished team commitments',
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      title: 'Overdue Tasks',
      value: counts.overdueTasks ?? 0,
      desc: 'Past deadline & incomplete',
      icon: AlertTriangle,
      tone: 'bg-rose-50 text-rose-700',
    },
    {
      title: 'Upcoming Deadlines',
      value: counts.upcomingDeadlinesCount ?? 0,
      desc: 'Due within the next 7 days',
      icon: CalendarClock,
      tone: 'bg-amber-50 text-amber-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Pending Review Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {workspace?.name || 'Workspace'} Overview
          </h2>
          <p className="text-sm text-slate-500">
            Live meeting intelligence metrics and task execution status.
          </p>
        </div>
        {isOwner && counts.pendingReviewCount > 0 && (
          <Link
            to="/meetings"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium hover:bg-amber-100/70 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {counts.pendingReviewCount} AI action{' '}
            {counts.pendingReviewCount === 1 ? 'item' : 'items'} awaiting human review
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => (
          <div
            key={card.title}
            className="bg-white rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3"
          >
            <div>
              <div className="text-xs font-medium text-slate-500">{card.title}</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{card.value}</div>
              <div className="text-xs text-slate-400 mt-1">{card.desc}</div>
            </div>
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${card.tone}`}>
              <card.icon className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Tasks by Status</h3>
          {counts.totalTasks === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No confirmed tasks yet
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.tasksByStatus || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {(charts.tasksByStatus || []).map((_, idx) => (
                      <Cell key={idx} fill={STATUS_COLORS[idx % STATUS_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Tasks by Priority</h3>
          {counts.totalTasks === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No confirmed tasks yet
            </div>
          ) : (
            <div className="h-52 flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.tasksByPriority || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {(charts.tasksByPriority || []).map((_, idx) => (
                        <Cell key={idx} fill={PRIORITY_COLORS[idx % PRIORITY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-center gap-4 text-xs text-slate-600">
                {(charts.tasksByPriority || []).map((entry, idx) => (
                  <span key={entry.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: PRIORITY_COLORS[idx % PRIORITY_COLORS.length] }}
                    />
                    {entry.name}: {entry.value}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Meeting Activity (Last 6 Months)
          </h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.meetingActivity || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="meetings" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Panels: Recent Meetings & Upcoming Deadlines */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Recent Meetings</h3>
            <Link to="/meetings" className="text-xs font-medium text-emerald-700 hover:underline">
              View all
            </Link>
          </div>
          {recentMeetings.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Mic}
                title="No meetings yet"
                description="Upload your first recording or launch a sample meeting."
                action={
                  <Button size="sm" onClick={() => navigate('/meetings')}>
                    Go to Meetings
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentMeetings.map((m) => (
                <div
                  key={m._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/meetings/${m._id}`}
                        className="text-sm font-medium text-slate-900 hover:text-emerald-700 truncate"
                      >
                        {m.title}
                      </Link>
                      <StatusBadge status={m.processingStatus} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                      <span>{formatDate(m.meetingDate)}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(m.audioMetadata?.duration)}
                      </span>
                      <span>{m.extractedTasksCount} tasks</span>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/meetings/${m._id}`)}
                  >
                    Open
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Upcoming Deadlines</h3>
            <Link to="/tasks" className="text-xs font-medium text-emerald-700 hover:underline">
              Manage tasks
            </Link>
          </div>
          {upcomingTasks.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CalendarClock}
                title="No upcoming deadlines"
                description="Confirmed tasks with deadlines will appear here."
              />
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingTasks.map((t) => (
                <div
                  key={t._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to="/tasks"
                        className="text-sm font-medium text-slate-900 hover:text-emerald-700 truncate"
                      >
                        {t.title}
                      </Link>
                      {t.isOverdue && <Badge tone="rose">Overdue</Badge>}
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                      <span>{t.assignedTo?.name || 'Unassigned'}</span>
                      <span className={t.isOverdue ? 'text-rose-600 font-medium' : ''}>
                        Due {formatDate(t.deadline)}
                      </span>
                    </div>
                  </div>
                  <PriorityBadge priority={t.priority} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
