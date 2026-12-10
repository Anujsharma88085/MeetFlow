import { useCallback, useEffect, useState } from 'react';
import { Mail, Shield, Trash2, UserPlus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ConfirmDialog } from '../components/common/Modal';
import { EmptyState, ErrorState, LoadingSpinner } from '../components/common/StateViews';

export default function TeamPage() {
  const { user, workspace, isOwner } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/workspaces/members');
      setMembers(res.data.data.members || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setAdding(true);
    try {
      const res = await api.post('/workspaces/members', { email: email.trim() });
      setMembers(res.data.data.members || []);
      setEmail('');
      toast.success('Member added to workspace');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    setRemoving(true);
    try {
      const res = await api.delete(`/workspaces/members/${memberToRemove.id}`);
      setMembers(res.data.data.members || []);
      toast.success(`${memberToRemove.name} removed from workspace`);
      setMemberToRemove(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRemoving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading team members..." />;
  if (error) return <ErrorState message={error} onRetry={loadMembers} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {workspace?.name || 'Workspace'} Team
          </h2>
          <p className="text-sm text-slate-500">
            Collaborate on meeting insights and assign confirmed action items to workspace members.
          </p>
        </div>
        <Badge tone="emerald">
          <Users className="w-3.5 h-3.5" />
          {members.length} {members.length === 1 ? 'Member' : 'Members'}
        </Badge>
      </div>

      {isOwner && (
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-600" />
            Add existing user by email
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            The user must already have a registered MeetFlow account.
          </p>
          <form onSubmit={handleAddMember} className="mt-3 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <Button type="submit" loading={adding}>
              Add Member
            </Button>
          </form>
        </div>
      )}

      {members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members yet"
          description="Add registered teammates to collaborate in this workspace."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Joined</th>
                  {isOwner && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {m.profileImage ? (
                          <img
                            src={m.profileImage}
                            alt={m.name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center shrink-0">
                            {m.name
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-slate-900">
                            {m.name}{' '}
                            {m.id === user?.id && (
                              <span className="text-xs text-slate-400 font-normal">(You)</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">{m.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={m.role === 'OWNER' ? 'emerald' : 'slate'}>
                        <Shield className="w-3 h-3" />
                        {m.role}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-xs">
                      {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString() : '—'}
                    </td>
                    {isOwner && (
                      <td className="py-3.5 px-4 text-right">
                        {m.role !== 'OWNER' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setMemberToRemove(m)}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">Owner</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        title="Remove workspace member"
        description={`Are you sure you want to remove ${memberToRemove?.name} from ${workspace?.name}? They will lose access to workspace meetings and tasks.`}
        confirmLabel="Remove member"
      />
    </div>
  );
}
