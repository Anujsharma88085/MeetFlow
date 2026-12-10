import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckSquare,
  ExternalLink,
  Kanban,
  List,
  Quote,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge, PriorityBadge, StatusBadge } from '../components/common/Badge';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import { EmptyState, ErrorState, LoadingSpinner } from '../components/common/StateViews';
import { formatDate, formatDateInput } from '../utils/formatters';

const COLUMNS = [
  { key: 'TODO', label: 'To Do', dot: 'bg-slate-400' },
  { key: 'IN_PROGRESS', label: 'In Progress', dot: 'bg-sky-500' },
  { key: 'COMPLETED', label: 'Completed', dot: 'bg-emerald-500' },
];

export default function TasksPage() {
  const { user, isOwner } = useAuth();

  const [scope, setScope] = useState('all'); // 'all' | 'mine'
  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'list'
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [deadlineFilter, setDeadlineFilter] = useState('');

  const [selectedTask, setSelectedTask] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const endpoint = scope === 'mine' ? '/tasks/my-tasks' : '/tasks';
      const [tasksRes, membersRes] = await Promise.all([
        api.get(endpoint, {
          params: {
            search,
            status: statusFilter,
            priority: priorityFilter,
            assignedTo: scope === 'mine' ? '' : assigneeFilter,
            deadline: deadlineFilter,
          },
        }),
        api.get('/workspaces/members'),
      ]);
      setTasks(tasksRes.data.data.tasks || []);
      setMembers(membersRes.data.data.members || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [scope, search, statusFilter, priorityFilter, assigneeFilter, deadlineFilter]);

  useEffect(() => {
    const timer = setTimeout(loadTasks, 180);
    return () => clearTimeout(timer);
  }, [loadTasks]);

  const canUpdateStatus = (task) => {
    if (isOwner) return true;
    const assignedId = task.assignedTo?._id || task.assignedTo?.id || task.assignedTo;
    return assignedId && assignedId.toString() === user?.id?.toString();
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      const res = await api.patch(`/tasks/${taskId}`, { status: newStatus });
      const updated = res.data.data.task;
      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
      toast.success('Task status updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openTaskModal = (task) => {
    setSelectedTask(task);
    setDraft({
      title: task.title || '',
      description: task.description || '',
      assignedTo: task.assignedTo?._id || '',
      deadline: formatDateInput(task.deadline),
      priority: task.priority || 'MEDIUM',
      status: task.status || 'TODO',
    });
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!selectedTask || !draft) return;
    setSaving(true);
    try {
      const payload = isOwner
        ? {
            title: draft.title.trim(),
            description: draft.description.trim(),
            assignedTo: draft.assignedTo || null,
            deadline: draft.deadline || null,
            priority: draft.priority,
            status: draft.status,
          }
        : { status: draft.status };

      const res = await api.patch(`/tasks/${selectedTask._id}`, payload);
      const updated = res.data.data.task;
      setTasks((prev) => prev.map((t) => (t._id === selectedTask._id ? updated : t)));
      setSelectedTask(null);
      toast.success('Task updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/tasks/${taskToDelete._id}`);
      setTasks((prev) => prev.filter((t) => t._id !== taskToDelete._id));
      setTaskToDelete(null);
      setSelectedTask(null);
      toast.success('Task deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Toggles */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Task Management</h2>
          <p className="text-sm text-slate-500">
            Track confirmed action items from meetings across To Do, In Progress, and Completed.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                scope === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Tasks
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                scope === 'mine' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Tasks
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              title="Kanban view"
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Kanban className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="List view"
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-slate-100 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search confirmed tasks..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"
          aria-label="Filter by priority"
        >
          <option value="">All priorities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        {scope === 'all' ? (
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"
            aria-label="Filter by assignee"
          >
            <option value="">All assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        ) : (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
        )}

        <select
          value={deadlineFilter}
          onChange={(e) => setDeadlineFilter(e.target.value)}
          className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white"
          aria-label="Filter by deadline"
        >
          <option value="">All deadlines</option>
          <option value="overdue">Overdue</option>
          <option value="today">Due today</option>
          <option value="week">Due within 7 days</option>
          <option value="upcoming">Upcoming</option>
        </select>
      </div>

      {/* Main Content */}
      {loading ? (
        <LoadingSpinner label="Loading tasks..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadTasks} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No confirmed tasks match your filters"
          description="Confirm AI-extracted action items from a meeting to start tracking them here."
          action={
            <Link
              to="/meetings"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
            >
              Go to Meetings
            </Link>
          }
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid md:grid-cols-3 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className="bg-slate-100/70 rounded-xl border border-slate-200 p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                    <h3 className="text-sm font-semibold text-slate-800">{col.label}</h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white/50">
                      No tasks in {col.label}
                    </div>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task._id}
                        className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-2xs space-y-2.5 hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openTaskModal(task)}
                            className="text-sm font-medium text-slate-900 hover:text-emerald-700 text-left leading-snug cursor-pointer"
                          >
                            {task.title}
                          </button>
                          <PriorityBadge priority={task.priority} />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3 text-slate-400" />
                            {task.assignedTo?.name || 'Unassigned'}
                          </span>
                          {task.deadline && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                task.isOverdue ? 'text-rose-600 font-medium' : ''
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {formatDate(task.deadline)}
                            </span>
                          )}
                          {task.isOverdue && (
                            <Badge tone="rose">
                              <AlertCircle className="w-3 h-3" />
                              Overdue
                            </Badge>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          {task.meeting ? (
                            <Link
                              to={`/meetings/${task.meeting._id}`}
                              className="text-[11px] text-slate-500 hover:text-emerald-700 truncate max-w-[140px]"
                              title={task.meeting.title}
                            >
                              {task.meeting.title}
                            </Link>
                          ) : (
                            <span />
                          )}

                          {canUpdateStatus(task) ? (
                            <select
                              value={task.status}
                              onChange={(e) => handleStatusChange(task._id, e.target.value)}
                              className="h-7 px-2 rounded border border-slate-200 text-xs bg-slate-50 text-slate-700"
                              aria-label={`Change status for ${task.title}`}
                            >
                              <option value="TODO">To Do</option>
                              <option value="IN_PROGRESS">In Progress</option>
                              <option value="COMPLETED">Completed</option>
                            </select>
                          ) : (
                            <StatusBadge status={task.status} />
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tasks.map((task) => (
                  <tr key={task._id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => openTaskModal(task)}
                        className="font-medium text-slate-900 hover:text-emerald-700 text-left cursor-pointer"
                      >
                        {task.title}
                      </button>
                      {task.meeting && (
                        <div className="text-xs text-slate-400 mt-0.5">{task.meeting.title}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 text-xs">
                      {task.assignedTo?.name || 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4">
                      <PriorityBadge priority={task.priority} />
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className={task.isOverdue ? 'text-rose-600 font-medium' : 'text-slate-600'}>
                          {formatDate(task.deadline)}
                        </span>
                        {task.isOverdue && <Badge tone="rose">Overdue</Badge>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {canUpdateStatus(task) ? (
                        <select
                          value={task.status}
                          onChange={(e) => handleStatusChange(task._id, e.target.value)}
                          className="h-8 px-2.5 rounded-md border border-slate-200 text-xs bg-white"
                        >
                          <option value="TODO">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      ) : (
                        <StatusBadge status={task.status} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Task Details / Edit Modal */}
      <Modal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title="Task Details"
        subtitle={selectedTask?.meeting ? `From meeting: ${selectedTask.meeting.title}` : undefined}
      >
        {selectedTask && draft && (
          <form onSubmit={handleSaveTask} className="space-y-4">
            {selectedTask.evidence && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                <Quote className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 not-italic block mb-0.5">
                    Source transcript evidence
                  </span>
                  <span className="italic">&ldquo;{selectedTask.evidence}&rdquo;</span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
              <input
                type="text"
                disabled={!isOwner}
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea
                rows={3}
                disabled={!isOwner}
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                className="w-full p-3 rounded-lg border border-slate-200 text-sm disabled:bg-slate-50"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  disabled={!canUpdateStatus(selectedTask)}
                  value={draft.status}
                  onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm bg-white disabled:bg-slate-50"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
                <select
                  disabled={!isOwner}
                  value={draft.priority}
                  onChange={(e) => setDraft((d) => ({ ...d, priority: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm bg-white disabled:bg-slate-50"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
                <select
                  disabled={!isOwner}
                  value={draft.assignedTo}
                  onChange={(e) => setDraft((d) => ({ ...d, assignedTo: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm bg-white disabled:bg-slate-50"
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deadline</label>
                <input
                  type="date"
                  disabled={!isOwner}
                  value={draft.deadline}
                  onChange={(e) => setDraft((d) => ({ ...d, deadline: e.target.value }))}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {selectedTask.meeting && (
                  <Link
                    to={`/meetings/${selectedTask.meeting._id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                  >
                    View Meeting
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                )}
                {isOwner && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTaskToDelete(selectedTask)}
                    className="text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setSelectedTask(null)}>
                  Close
                </Button>
                {canUpdateStatus(selectedTask) && (
                  <Button type="submit" loading={saving}>
                    Save Changes
                  </Button>
                )}
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={handleDeleteTask}
        loading={deleting}
        title="Delete task"
        description={`Are you sure you want to delete "${taskToDelete?.title}"?`}
        confirmLabel="Delete task"
      />
    </div>
  );
}
