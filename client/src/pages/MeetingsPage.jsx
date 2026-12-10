import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Mic,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge, StatusBadge } from '../components/common/Badge';
import { ConfirmDialog } from '../components/common/Modal';
import { EmptyState, ErrorState, LoadingSpinner } from '../components/common/StateViews';
import { UploadMeetingModal } from '../components/meetings/UploadMeetingModal';
import { formatDate, formatDuration } from '../utils/formatters';

export default function MeetingsPage() {
  const { isOwner } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [meetings, setMeetings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [uploadOpen, setUploadOpen] = useState(() => searchParams.get('upload') === '1');
  const [creatingSample, setCreatingSample] = useState(false);
  const [meetingToDelete, setMeetingToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('upload') === '1') {
      setUploadOpen(true);
      searchParams.delete('upload');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const fetchMeetings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/meetings', {
        params: { search, status, sort, page, limit: 8 },
      });
      setMeetings(res.data.data.meetings || []);
      setPagination(res.data.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, status, sort, page]);

  useEffect(() => {
    const timer = setTimeout(fetchMeetings, 200);
    return () => clearTimeout(timer);
  }, [fetchMeetings]);

  const handleTrySample = async () => {
    setCreatingSample(true);
    try {
      const res = await api.post('/meetings/sample');
      const created = res.data.data.meeting;
      toast.success('Sample meeting created');
      navigate(`/meetings/${created._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreatingSample(false);
    }
  };

  const handleDelete = async () => {
    if (!meetingToDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/meetings/${meetingToDelete._id}`);
      toast.success('Meeting deleted');
      setMeetingToDelete(null);
      fetchMeetings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Workspace Meetings</h2>
          <p className="text-sm text-slate-500">
            Upload recordings to generate transcripts, decisions, and reviewable action items.
          </p>
        </div>
        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleTrySample} loading={creatingSample}>
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Try Sample Meeting
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <Plus className="w-4 h-4" />
              Upload Recording
            </Button>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search meetings by title..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="PROCESSING">Processing</option>
            <option value="COMPLETED">Completed</option>
            <option value="FAILED">Failed</option>
          </select>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            aria-label="Sort meetings"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingSpinner label="Loading meetings..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchMeetings} />
      ) : meetings.length === 0 ? (
        <EmptyState
          icon={Mic}
          title="No meetings found"
          description={
            search || status
              ? 'Try adjusting your search query or status filter.'
              : 'Upload a meeting recording or create a sample meeting to experience the full MeetFlow pipeline.'
          }
          action={
            isOwner && !search && !status ? (
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button variant="secondary" onClick={handleTrySample} loading={creatingSample}>
                  Try Sample Meeting
                </Button>
                <Button onClick={() => setUploadOpen(true)}>Upload Recording</Button>
              </div>
            ) : null
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="divide-y divide-slate-100">
            {meetings.map((meeting) => (
              <div
                key={meeting._id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/meetings/${meeting._id}`)}
                      className="text-sm font-semibold text-slate-900 hover:text-emerald-700 text-left truncate cursor-pointer"
                    >
                      {meeting.title}
                    </button>
                    <StatusBadge status={meeting.processingStatus} />
                    {meeting.isSample && <Badge tone="indigo">Sample Demo</Badge>}
                  </div>
                  {meeting.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                      {meeting.description}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {formatDate(meeting.meetingDate)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {formatDuration(meeting.audioMetadata?.duration)}
                    </span>
                    <span>
                      {meeting.pendingReviewCount > 0 ? (
                        <span className="text-amber-700 font-medium">
                          {meeting.pendingReviewCount} pending review
                        </span>
                      ) : (
                        <span>{meeting.confirmedTaskCount || 0} confirmed tasks</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/meetings/${meeting._id}`)}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Open
                  </Button>
                  {isOwner && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMeetingToDelete(meeting)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      aria-label={`Delete ${meeting.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} meetings)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <UploadMeetingModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(created) => {
          setUploadOpen(false);
          navigate(`/meetings/${created._id}`);
        }}
      />

      <ConfirmDialog
        open={Boolean(meetingToDelete)}
        onClose={() => setMeetingToDelete(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete meeting"
        description={`Deleting "${meetingToDelete?.title}" will permanently remove its transcript, insights, stored audio recording, and associated tasks.`}
        confirmLabel="Delete meeting"
      />
    </div>
  );
}
