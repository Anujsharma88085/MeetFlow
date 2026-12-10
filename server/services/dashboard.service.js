import { Meeting } from '../models/Meeting.js';
import { Task } from '../models/Task.js';
import { computeIsOverdue } from './task.service.js';

export async function getDashboardStats(workspaceId) {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [totalMeetings, confirmedTasks, pendingReviewCount, meetingsForTimeline] =
    await Promise.all([
      Meeting.countDocuments({ workspace: workspaceId }),
      Task.find({ workspace: workspaceId, reviewStatus: 'CONFIRMED' })
        .select('status priority deadline')
        .lean(),
      Task.countDocuments({ workspace: workspaceId, reviewStatus: 'PENDING_REVIEW' }),
      Meeting.find({
        workspace: workspaceId,
        meetingDate: {
          $gte: new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000),
        },
      })
        .select('meetingDate')
        .lean(),
    ]);

  let todoTasks = 0;
  let inProgressTasks = 0;
  let completedTasks = 0;
  let overdueTasks = 0;
  let upcomingDeadlinesCount = 0;

  let highPriority = 0;
  let mediumPriority = 0;
  let lowPriority = 0;

  for (const task of confirmedTasks) {
    if (task.status === 'TODO') todoTasks += 1;
    else if (task.status === 'IN_PROGRESS') inProgressTasks += 1;
    else if (task.status === 'COMPLETED') completedTasks += 1;

    if (task.priority === 'HIGH') highPriority += 1;
    else if (task.priority === 'MEDIUM') mediumPriority += 1;
    else lowPriority += 1;

    if (computeIsOverdue(task, now)) {
      overdueTasks += 1;
    } else if (
      task.status !== 'COMPLETED' &&
      task.deadline &&
      new Date(task.deadline).getTime() <= nextWeek.getTime()
    ) {
      upcomingDeadlinesCount += 1;
    }
  }

  const totalTasks = confirmedTasks.length;
  const pendingTasks = todoTasks + inProgressTasks;

  // Build 6-month meeting activity chart buckets
  const monthBuckets = [];
  const monthMap = new Map();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const entry = { key, month: label, meetings: 0 };
    monthBuckets.push(entry);
    monthMap.set(key, entry);
  }

  for (const m of meetingsForTimeline) {
    if (!m.meetingDate) continue;
    const d = new Date(m.meetingDate);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    if (monthMap.has(key)) {
      monthMap.get(key).meetings += 1;
    }
  }

  return {
    counts: {
      totalMeetings,
      totalTasks,
      pendingTasks,
      todoTasks,
      inProgressTasks,
      completedTasks,
      overdueTasks,
      upcomingDeadlinesCount,
      pendingReviewCount,
    },
    charts: {
      tasksByStatus: [
        { name: 'To Do', value: todoTasks },
        { name: 'In Progress', value: inProgressTasks },
        { name: 'Completed', value: completedTasks },
      ],
      tasksByPriority: [
        { name: 'High', value: highPriority },
        { name: 'Medium', value: mediumPriority },
        { name: 'Low', value: lowPriority },
      ],
      meetingActivity: monthBuckets.map(({ month, meetings }) => ({ month, meetings })),
    },
  };
}

export async function getRecentDashboardMeetings(workspaceId) {
  const meetings = await Meeting.find({ workspace: workspaceId })
    .select('title meetingDate audioMetadata.duration processingStatus isSample createdAt')
    .sort({ meetingDate: -1, createdAt: -1 })
    .limit(5)
    .lean();

  const ids = meetings.map((m) => m._id);
  const counts = await Task.aggregate([
    { $match: { meeting: { $in: ids }, reviewStatus: { $ne: 'REJECTED' } } },
    { $group: { _id: '$meeting', total: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((c) => [c._id.toString(), c.total]));

  return meetings.map((m) => ({
    ...m,
    extractedTasksCount: countMap.get(m._id.toString()) || 0,
  }));
}

export async function getUpcomingDashboardTasks(workspaceId) {
  const now = new Date();
  const tasks = await Task.find({
    workspace: workspaceId,
    reviewStatus: 'CONFIRMED',
    status: { $ne: 'COMPLETED' },
    deadline: { $ne: null },
  })
    .populate('assignedTo', 'name email profileImage')
    .populate('meeting', 'title')
    .sort({ deadline: 1 })
    .limit(6)
    .lean();

  return tasks.map((t) => ({
    ...t,
    isOverdue: computeIsOverdue(t, now),
  }));
}
