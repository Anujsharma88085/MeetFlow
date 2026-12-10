import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileAudio,
  FileText,
  ListChecks,
  Loader2,
  Quote,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { Badge, PriorityBadge, StatusBadge } from '../components/common/Badge';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import { EmptyState, ErrorState, LoadingSpinner } from '../components/common/StateViews';
import { formatBytes, formatDate, formatDateInput, formatDuration } from '../utils/formatters';

const STAGES = [
  { key: 'UPLOADING', label: 'Uploading recording' },
  { key: 'TRANSCRIBING', label: 'Transcribing audio' },
  { key: 'ANALYZING', label: 'Analyzing meeting' },
  { key: 'SAVING', label: 'Saving meeting insights' },
  { key: 'COMPLETED', label: 'Completed' },
];

export default function MeetingDetailsPage() {
  const { meetingId } = useParams();
  const { isOwner } = useAuth();

  const [meeting, setMeeting] = useState(null);
  const [actionItems, setActionItems] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  // Transcript editing
  const [editingTranscript, setEditingTranscript] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [savingTranscript, setSavingTranscript] = useState(false);
  const [regenConfirmOpen, setRegenConfirmOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // Action item editing modal
  const [editingItem, setEditingItem] = useState(null);
  const [itemDraft, setItemDraft] = useState({
    title: '',
    description: '',
    assignedTo: '',
    deadline: '',
    priority: 'MEDIUM',
  });
  const [savingItem, setSavingItem] = useState(false);
  const [busyItemId, setBusyItemId] = useState(null);

  const loadMeetingData = useCallback(async () => {
    setError(null);
    try {
      const [meetingRes, itemsRes, membersRes] = await Promise.all([
        api.get(`/meetings/${meetingId}`),
        api.get(`/meetings/${meetingId}/action-items`),
        api.get('/workspaces/members'),
      ]);
      const m = meetingRes.data.data.meeting;
      setMeeting(m);
      setTranscriptDraft(m.transcript || '');
      setActionItems(itemsRes.data.data.actionItems || []);
      setMembers(membersRes.data.data.members || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    setLoading(true);
    loadMeetingData();
  }, [loadMeetingData]);

  // Poll status while meeting is processing
  useEffect(() => {
    if (!meeting) return;
    if (!['UPLOADED', 'PROCESSING'].includes(meeting.processingStatus)) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/meetings/${meetingId}/status`);
        const statusData = res.data.data;
        setMeeting((prev) => (prev ? { ...prev, ...statusData } : prev));
        if (['COMPLETED', 'FAILED'].includes(statusData.processingStatus)) {
          loadMeetingData();
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [meeting?.processingStatus, meetingId, loadMeetingData]);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await api.post(`/meetings/${meetingId}/retry`);
      toast.success('Retrying meeting processing...');
      await loadMeetingData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRetrying(false);
    }
  };

  const handleSaveTranscript = async () => {
    if (!transcriptDraft.trim() || transcriptDraft.trim().length < 10) {
      toast.error('Transcript must be at least 10 characters.');
      return;
    }
    setSavingTranscript(true);
    try {
      const res = await api.patch(`/meetings/${meetingId}/transcript`, {
        transcript: transcriptDraft.trim(),
      });
      setMeeting((prev) => ({ ...prev, transcript: res.data.data.meeting.transcript }));
      setEditingTranscript(false);
      toast.success('Transcript saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingTranscript(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await api.post(`/meetings/${meetingId}/regenerate`);
      setRegenConfirmOpen(false);
      toast.success('Regenerating AI insights...');
      await loadMeetingData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRegenerating(false);
    }
  };

  const handleQuickAssign = async (itemId, assignedTo) => {
    setBusyItemId(itemId);
    try {
      await api.patch(`/action-items/${itemId}`, { assignedTo: assignedTo || null });
      toast.success('Assignee updated');
      await loadMeetingData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleConfirmItem = async (item) => {
    setBusyItemId(item._id);
    try {
      await api.post(`/action-items/${item._id}/confirm`, {
        assignedTo: item.assignedTo?._id || item.assignedTo || null,
      });
      toast.success('Task confirmed and added to workspace tasks');
      await loadMeetingData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRejectItem = async (itemId) => {
    setBusyItemId(itemId);
    try {
      await api.post(`/action-items/${itemId}/reject`);
      toast.success('Action item rejected');
      await loadMeetingData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyItemId(null);
    }
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    const suggestedId =
      item.assignedTo?._id ||
      (item.assigneeMatch?.status === 'SINGLE_MATCH'
        ? item.assigneeMatch.candidates[0]?.id
        : '') ||
      '';
    setItemDraft({
      title: item.title || '',
      description: item.description || '',
      assignedTo: suggestedId,
      deadline: formatDateInput(item.deadline),
      priority: item.priority || 'MEDIUM',
    });
  };

  const handleSaveAndConfirm = async (confirmNow = false) => {
    if (!editingItem) return;
    setSavingItem(true);
    try {
      const payload = {
        title: itemDraft.title.trim(),
        description: itemDraft.description.trim(),
        assignedTo: itemDraft.assignedTo || null,
        deadline: itemDraft.deadline || null,
        priority: itemDraft.priority,
      };
      if (confirmNow) {
        await api.post(`/action-items/${editingItem._id}/confirm`, payload);
        toast.success('Action item updated and confirmed');
      } else {
        await api.patch(`/action-items/${editingItem._id}`, payload);
        toast.success('Action item updated');
      }
      setEditingItem(null);
      await loadMeetingData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingItem(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading meeting details..." />;
  if (error) return <ErrorState message={error} onRetry={loadMeetingData} />;
  if (!meeting) return null;

  const isProcessing = ['UPLOADED', 'PROCESSING'].includes(meeting.processingStatus);
  const currentStageIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.key === meeting.processingStage)
  );

  const pendingItems = actionItems.filter((i) => i.reviewStatus === 'PENDING_REVIEW');
  const confirmedItems = actionItems.filter((i) => i.reviewStatus === 'CONFIRMED');
  const rejectedItems = actionItems.filter((i) => i.reviewStatus === 'REJECTED');

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/meetings"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Meetings
        </Link>
      </div>

      {/* Meeting Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">{meeting.title}</h2>
              <StatusBadge status={meeting.processingStatus} />
              {meeting.isSample && <Badge tone="indigo">Sample Demo Data</Badge>}
            </div>
            {meeting.description && (
              <p className="text-sm text-slate-600 max-w-3xl">{meeting.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {formatDate(meeting.meetingDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Duration: {formatDuration(meeting.audioMetadata?.duration)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ListChecks className="w-3.5 h-3.5 text-slate-400" />
                {confirmedItems.length} confirmed / {pendingItems.length} pending review
              </span>
            </div>
          </div>

          {meeting.audioUrl && (
            <div className="lg:w-80 shrink-0">
              <audio controls src={meeting.audioUrl} className="w-full h-10" preload="metadata" />
            </div>
          )}
        </div>

        {/* Processing Status Banner */}
        {isProcessing && (
          <div className="mt-5 p-4 rounded-xl bg-sky-50 border border-sky-200">
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-900">
              <Loader2 className="w-4 h-4 animate-spin text-sky-600" />
              Processing meeting recording...
            </div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STAGES.map((stage, idx) => {
                const done = idx < currentStageIdx;
                const active = idx === currentStageIdx;
                return (
                  <div
                    key={stage.key}
                    className={`px-2.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
                      done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : active
                        ? 'bg-white border-sky-300 text-sky-800 shadow-xs'
                        : 'bg-white/60 border-sky-100 text-slate-400'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                    )}
                    <span className="truncate">{stage.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Failure Banner */}
        {meeting.processingStatus === 'FAILED' && (
          <div className="mt-5 p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-rose-900">
                  Processing encountered an error
                </div>
                <p className="text-xs text-rose-700 mt-0.5">
                  {meeting.processingError || 'An unexpected error occurred during processing.'}
                </p>
                {meeting.transcript && (
                  <p className="text-xs text-rose-600 mt-1">
                    Transcript was preserved — retrying will resume directly at AI analysis.
                  </p>
                )}
              </div>
            </div>
            {isOwner && (
              <Button variant="danger" size="sm" onClick={handleRetry} loading={retrying}>
                <RotateCcw className="w-3.5 h-3.5" />
                Retry Processing
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-1 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview', icon: Sparkles },
          { id: 'transcript', label: 'Transcript', icon: FileText },
          {
            id: 'action-items',
            label: `Action Items (${pendingItems.length + confirmedItems.length})`,
            icon: ListChecks,
          },
          { id: 'recording', label: 'Recording', icon: FileAudio },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Executive Summary</h3>
                <Badge tone="slate">AI Generated</Badge>
              </div>
              {meeting.summary?.executiveSummary ? (
                <>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {meeting.summary.executiveSummary}
                  </p>
                  {meeting.summary.context && (
                    <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
                      <span className="font-medium text-slate-700">Context:</span>{' '}
                      {meeting.summary.context}
                    </p>
                  )}
                  {meeting.summary.mainTopics?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {meeting.summary.mainTopics.map((topic, i) => (
                        <Badge key={i} tone="emerald">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  {isProcessing
                    ? 'Summary will appear once AI analysis completes.'
                    : 'No summary available yet.'}
                </p>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Key Discussion Points</h3>
              {meeting.keyPoints?.length > 0 ? (
                <div className="space-y-3">
                  {meeting.keyPoints.map((kp, idx) => (
                    <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                      <div className="text-sm font-medium text-slate-900">{kp.title}</div>
                      {kp.description && (
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {kp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No key discussion points extracted yet.</p>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Decisions Made</h3>
              {meeting.decisions?.length > 0 ? (
                <div className="space-y-3">
                  {meeting.decisions.map((d, idx) => (
                    <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                      <div className="text-sm font-medium text-slate-900">{d.description}</div>
                      {d.context && <p className="text-xs text-slate-500 mt-1">{d.context}</p>}
                      {d.evidence && (
                        <div className="mt-2 pl-2.5 border-l-2 border-emerald-400 text-xs text-slate-600 italic">
                          &ldquo;{d.evidence}&rdquo;
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No decisions extracted.</p>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Action Item Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Pending human review</span>
                  <span className="font-semibold text-amber-700">{pendingItems.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Confirmed tasks</span>
                  <span className="font-semibold text-emerald-700">{confirmedItems.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Rejected suggestions</span>
                  <span className="font-semibold text-slate-500">{rejectedItems.length}</span>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="w-full mt-4"
                onClick={() => setActiveTab('action-items')}
              >
                Review Action Items
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Transcript */}
      {activeTab === 'transcript' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Meeting Transcript</h3>
              {meeting.transcriptModel && (
                <p className="text-xs text-slate-500">
                  Generated using {meeting.transcriptModel}
                </p>
              )}
            </div>
            {isOwner && meeting.transcript && (
              <div className="flex flex-wrap items-center gap-2">
                {editingTranscript ? (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingTranscript(false);
                        setTranscriptDraft(meeting.transcript || '');
                      }}
                    >
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleSaveTranscript} loading={savingTranscript}>
                      Save Transcript
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditingTranscript(true)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit Transcript
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => setRegenConfirmOpen(true)}
                      disabled={isProcessing}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Regenerate AI Insights
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>

          {editingTranscript ? (
            <textarea
              rows={14}
              value={transcriptDraft}
              onChange={(e) => setTranscriptDraft(e.target.value)}
              className="w-full p-4 rounded-lg border border-slate-200 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
            />
          ) : meeting.transcript ? (
            <div className="space-y-4">
              {meeting.transcriptSegments?.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Timestamped Segments
                  </div>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 max-h-96 overflow-y-auto">
                    {meeting.transcriptSegments.map((seg, idx) => (
                      <div key={idx} className="p-3 flex gap-3 text-sm">
                        <span className="text-xs font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded h-fit shrink-0">
                          {formatDuration(seg.start)}
                        </span>
                        <p className="text-slate-700 leading-relaxed">{seg.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Full Transcript
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {meeting.transcript}
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title="No transcript yet"
              description={
                isProcessing
                  ? 'Transcription is currently in progress.'
                  : 'Transcript is not available for this meeting.'
              }
            />
          )}
        </div>
      )}

      {/* Tab 3: Action Items (Human Review) */}
      {activeTab === 'action-items' && (
        <div className="space-y-6">
          {/* Pending Human Review Section */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  AI-Extracted Action Items (Pending Review)
                </h3>
                <p className="text-xs text-slate-500">
                  Review AI suggestions, verify assignees and deadlines, then confirm to create
                  trackable workspace tasks.
                </p>
              </div>
              <Badge tone="amber">{pendingItems.length} pending</Badge>
            </div>

            {pendingItems.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="No pending action items"
                description="All extracted action items from this meeting have been reviewed."
              />
            ) : (
              <div className="space-y-3">
                {pendingItems.map((item) => {
                  const match = item.assigneeMatch || { status: 'UNSPECIFIED', candidates: [] };
                  const selectedMemberId =
                    item.assignedTo?._id ||
                    (match.status === 'SINGLE_MATCH' ? match.candidates[0]?.id : '') ||
                    '';

                  return (
                    <div
                      key={item._id}
                      className="bg-white rounded-xl border border-amber-200/80 p-5 space-y-3 shadow-2xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
                            <StatusBadge status={item.reviewStatus} />
                            <PriorityBadge priority={item.priority} />
                            {item.aiConfidence !== null && (
                              <Badge tone="slate">
                                {Math.round(item.aiConfidence * 100)}% confidence
                              </Badge>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-sm text-slate-600">{item.description}</p>
                          )}
                        </div>

                        {isOwner && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openEditModal(item)}
                              disabled={busyItemId === item._id}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRejectItem(item._id)}
                              disabled={busyItemId === item._id}
                              className="text-rose-600 hover:bg-rose-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              loading={busyItemId === item._id}
                              onClick={() =>
                                handleConfirmItem({
                                  ...item,
                                  assignedTo: selectedMemberId || null,
                                })
                              }
                            >
                              <Check className="w-3.5 h-3.5" />
                              Confirm
                            </Button>
                          </div>
                        )}
                      </div>

                      {item.evidence && (
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                          <Quote className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="italic">&ldquo;{item.evidence}&rdquo;</span>
                        </div>
                      )}

                      <div className="grid sm:grid-cols-3 gap-3 pt-1 text-xs">
                        <div>
                          <span className="text-slate-400 block mb-1">
                            Assignee{' '}
                            {item.suggestedAssigneeName && (
                              <span className="text-slate-600">
                                (AI suggested: <strong>{item.suggestedAssigneeName}</strong>)
                              </span>
                            )}
                          </span>
                          {isOwner ? (
                            <select
                              value={selectedMemberId}
                              onChange={(e) => handleQuickAssign(item._id, e.target.value)}
                              className="w-full h-8 px-2.5 rounded-md border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                              <option value="">Unassigned</option>
                              {members.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} ({m.email})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="font-medium text-slate-700">
                              {item.assignedTo?.name || 'Unassigned'}
                            </span>
                          )}
                          {match.status === 'MULTIPLE_MATCHES' && !item.assignedTo && (
                            <p className="text-[11px] text-amber-700 mt-1">
                              Multiple members match &ldquo;{item.suggestedAssigneeName}&rdquo; —
                              please select one.
                            </p>
                          )}
                          {match.status === 'NO_MATCH' && !item.assignedTo && (
                            <p className="text-[11px] text-slate-500 mt-1">
                              No workspace member matched &ldquo;{item.suggestedAssigneeName}
                              &rdquo;.
                            </p>
                          )}
                        </div>

                        <div>
                          <span className="text-slate-400 block mb-1">Suggested Deadline</span>
                          <span className="font-medium text-slate-700">
                            {item.deadline ? formatDate(item.deadline) : 'No deadline specified'}
                          </span>
                        </div>

                        <div>
                          <span className="text-slate-400 block mb-1">Timestamp</span>
                          <span className="font-medium text-slate-700">
                            {item.sourceTimestamp || '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Confirmed Tasks Section */}
          <section className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Confirmed Workspace Tasks
                </h3>
                <p className="text-xs text-slate-500">
                  Verified tasks actively tracked in your workspace task board.
                </p>
              </div>
              <Badge tone="emerald">{confirmedItems.length} confirmed</Badge>
            </div>

            {confirmedItems.length === 0 ? (
              <p className="text-sm text-slate-500 bg-white p-4 rounded-xl border border-slate-200">
                No confirmed tasks from this meeting yet.
              </p>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                {confirmedItems.map((task) => (
                  <div
                    key={task._id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-slate-900">{task.title}</span>
                        <StatusBadge status={task.status} />
                        <PriorityBadge priority={task.priority} />
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          {task.assignedTo?.name || 'Unassigned'}
                        </span>
                        <span>Deadline: {formatDate(task.deadline)}</span>
                      </div>
                    </div>
                    <Link
                      to="/tasks"
                      className="text-xs font-medium text-emerald-700 hover:underline shrink-0"
                    >
                      Open in Tasks &rarr;
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 4: Recording */}
      {activeTab === 'recording' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Audio Recording</h3>
          {meeting.audioUrl ? (
            <>
              <audio controls src={meeting.audioUrl} className="w-full" preload="metadata" />
              <div className="grid sm:grid-cols-4 gap-4 pt-2 text-sm">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-400">Filename</div>
                  <div className="font-medium text-slate-800 truncate mt-0.5">
                    {meeting.audioMetadata?.originalFilename || 'Recording'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-400">Format</div>
                  <div className="font-medium text-slate-800 uppercase mt-0.5">
                    {meeting.audioMetadata?.format || '—'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-400">Duration</div>
                  <div className="font-medium text-slate-800 mt-0.5">
                    {formatDuration(meeting.audioMetadata?.duration)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-400">File Size</div>
                  <div className="font-medium text-slate-800 mt-0.5">
                    {formatBytes(meeting.audioMetadata?.bytes)}
                  </div>
                </div>
              </div>
              {isOwner && (
                <div>
                  <a
                    href={meeting.audioUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-4 h-4" />
                    Download Recording
                  </a>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={FileAudio}
              title="No audio file attached"
              description={
                meeting.isSample
                  ? 'This sample meeting uses a bundled demo transcript without an uploaded audio file.'
                  : 'No audio recording is stored for this meeting.'
              }
            />
          )}
        </div>
      )}

      {/* Edit Action Item Modal */}
      <Modal
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title="Review & Edit Action Item"
        subtitle="Update details before confirming into your workspace task board."
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Task title</label>
            <input
              type="text"
              value={itemDraft.title}
              onChange={(e) => setItemDraft((d) => ({ ...d, title: e.target.value }))}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={itemDraft.description}
              onChange={(e) => setItemDraft((d) => ({ ...d, description: e.target.value }))}
              className="w-full p-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
              <select
                value={itemDraft.assignedTo}
                onChange={(e) => setItemDraft((d) => ({ ...d, assignedTo: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm bg-white"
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
                value={itemDraft.deadline}
                onChange={(e) => setItemDraft((d) => ({ ...d, deadline: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={itemDraft.priority}
                onChange={(e) => setItemDraft((d) => ({ ...d, priority: e.target.value }))}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingItem(null)}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              loading={savingItem}
              onClick={() => handleSaveAndConfirm(false)}
            >
              Save Draft
            </Button>
            <Button loading={savingItem} onClick={() => handleSaveAndConfirm(true)}>
              Save & Confirm Task
            </Button>
          </div>
        </div>
      </Modal>

      {/* Regenerate Confirmation Dialog */}
      <ConfirmDialog
        open={regenConfirmOpen}
        onClose={() => setRegenConfirmOpen(false)}
        onConfirm={handleRegenerate}
        loading={regenerating}
        variant="primary"
        title="Regenerate AI insights?"
        description="Regenerating AI insights from the current transcript will replace the existing summary, decisions, and unreviewed action items. Already confirmed tasks will be preserved."
        confirmLabel="Regenerate Insights"
      />
    </div>
  );
}
