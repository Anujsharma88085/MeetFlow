import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../common/Logo';
import { Button } from '../common/Button';
import { getErrorMessage } from '../../services/api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/meetings', label: 'Meetings', icon: Mic },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function getPageMeta(pathname) {
  if (pathname.startsWith('/dashboard')) {
    return { title: 'Dashboard', breadcrumb: 'Workspace Overview' };
  }
  if (pathname.startsWith('/meetings/')) {
    return { title: 'Meeting Details', breadcrumb: 'Meetings / Details' };
  }
  if (pathname.startsWith('/meetings')) {
    return { title: 'Meetings', breadcrumb: 'Recordings & Insights' };
  }
  if (pathname.startsWith('/tasks')) {
    return { title: 'Tasks', breadcrumb: 'Action Items & Kanban' };
  }
  if (pathname.startsWith('/team')) {
    return { title: 'Team', breadcrumb: 'Workspace Members' };
  }
  if (pathname.startsWith('/settings')) {
    return { title: 'Settings', breadcrumb: 'Workspace & Profile' };
  }
  return { title: 'MeetFlow', breadcrumb: '' };
}

export function AppLayout() {
  const { user, workspace, workspaces, logout, switchWorkspace } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const { title, breadcrumb } = getPageMeta(location.pathname);

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out');
    navigate('/login');
  };

  const handleSwitchWorkspace = async (wsId) => {
    setWsDropdownOpen(false);
    if (wsId === workspace?.id) return;
    try {
      await switchWorkspace(wsId);
      toast.success('Switched workspace');
      window.location.reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100">
        <Link to="/dashboard" className="focus:outline-none">
          <Logo size="md" />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Workspace Switcher */}
      <div className="px-3 pt-3 pb-2 relative">
        <button
          type="button"
          onClick={() => setWsDropdownOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 transition-colors text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Workspace
            </div>
            <div className="text-sm font-semibold text-slate-800 truncate">
              {workspace?.name || 'My Workspace'}
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        {wsDropdownOpen && workspaces.length > 0 && (
          <div className="absolute left-3 right-3 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-30 py-1">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => handleSwitchWorkspace(ws.id)}
                className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                  ws.id === workspace?.id ? 'text-emerald-700 font-medium bg-emerald-50/50' : 'text-slate-700'
                }`}
              >
                <span className="truncate">{ws.name}</span>
                <span className="text-[11px] uppercase tracking-wide text-slate-400 ml-2">
                  {ws.role}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Bottom User Profile */}
      <div className="p-3 border-t border-slate-100">
        <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg bg-slate-50">
          {user?.profileImage ? (
            <img
              src={user.profileImage}
              alt={user.name || 'User'}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-slate-900 truncate">{user?.name}</div>
            <div className="text-xs text-slate-500 truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-50">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold text-slate-900 truncate">{title}</h1>
                {breadcrumb && (
                  <span className="hidden sm:inline text-xs text-slate-400">
                    / {breadcrumb}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              size="sm"
              onClick={() => navigate('/meetings?upload=1')}
              className="whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Upload Meeting</span>
              <span className="sm:hidden">Upload</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
