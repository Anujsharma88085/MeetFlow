import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getDashboardStats,
  getRecentDashboardMeetings,
  getUpcomingDashboardTasks,
} from '../services/dashboard.service.js';

export const dashboardStats = asyncHandler(async (req, res) => {
  const stats = await getDashboardStats(req.workspace._id);
  res.status(200).json({
    success: true,
    data: stats,
  });
});

export const recentMeetings = asyncHandler(async (req, res) => {
  const meetings = await getRecentDashboardMeetings(req.workspace._id);
  res.status(200).json({
    success: true,
    data: { meetings },
  });
});

export const upcomingTasks = asyncHandler(async (req, res) => {
  const tasks = await getUpcomingDashboardTasks(req.workspace._id);
  res.status(200).json({
    success: true,
    data: { tasks },
  });
});
