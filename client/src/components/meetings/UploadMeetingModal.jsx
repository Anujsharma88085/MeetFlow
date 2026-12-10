import { useState } from 'react';
import { FileAudio, UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, getErrorMessage } from '../../services/api';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { formatBytes } from '../../utils/formatters';

const ALLOWED_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.webm'];
const MAX_SIZE_BYTES = 25 * 1024 * 1024;

export function UploadMeetingModal({ open, onClose, onUploaded }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setMeetingDate(new Date().toISOString().slice(0, 10));
    setFile(null);
    setProgress(0);
  };

  const handleFileChange = (selectedFile) => {
    if (!selectedFile) return;
    const name = selectedFile.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
    if (!validExt) {
      toast.error('Unsupported format. Please select an MP3, WAV, M4A, or WEBM file.');
      return;
    }
    if (selectedFile.size === 0) {
      toast.error('The selected audio file is empty.');
      return;
    }
    if (selectedFile.size > MAX_SIZE_BYTES) {
      toast.error('Audio file exceeds the 25 MB maximum size limit.');
      return;
    }
    setFile(selectedFile);
    if (!title.trim()) {
      const base = selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(base);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || title.trim().length < 2) {
      toast.error('Please enter a meeting title (at least 2 characters).');
      return;
    }
    if (!file) {
      toast.error('Please select an audio recording to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    if (meetingDate) formData.append('meetingDate', meetingDate);
    formData.append('audio', file);

    setUploading(true);
    setProgress(0);
    try {
      const res = await api.post('/meetings/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      toast.success('Recording uploaded! AI processing started.');
      const created = res.data.data.meeting;
      resetForm();
      onUploaded?.(created);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload meeting'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!uploading) {
          resetForm();
          onClose();
        }
      }}
      title="Upload Meeting Recording"
      subtitle="Supported formats: MP3, WAV, M4A, WEBM (up to 25 MB)"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="meeting-title" className="block text-sm font-medium text-slate-700 mb-1">
            Meeting title
          </label>
          <input
            id="meeting-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Weekly Product Sync"
            className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label
            htmlFor="meeting-date"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Meeting date
          </label>
          <input
            id="meeting-date"
            type="date"
            value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label
            htmlFor="meeting-desc"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Description <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea
            id="meeting-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Agenda, participants, or context..."
            className="w-full p-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Audio recording
          </label>
          <label className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed border-slate-200 hover:border-emerald-400 bg-slate-50/60 cursor-pointer transition-colors">
            <input
              type="file"
              accept=".mp3,.wav,.m4a,.webm,audio/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
              disabled={uploading}
            />
            {file ? (
              <div className="flex items-center gap-3 text-left w-full">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <FileAudio className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 truncate">{file.name}</div>
                  <div className="text-xs text-slate-500">{formatBytes(file.size)}</div>
                </div>
                <span className="text-xs font-medium text-emerald-600">Change</span>
              </div>
            ) : (
              <>
                <UploadCloud className="w-6 h-6 text-slate-400 mb-2" />
                <span className="text-sm font-medium text-slate-700">
                  Click to choose an audio file
                </span>
                <span className="text-xs text-slate-400 mt-0.5">
                  MP3, WAV, M4A, or WEBM up to 25 MB
                </span>
              </>
            )}
          </label>
        </div>

        {uploading && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Uploading to secure storage...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <Button
            variant="secondary"
            onClick={() => {
              resetForm();
              onClose();
            }}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button type="submit" loading={uploading}>
            Upload & Process
          </Button>
        </div>
      </form>
    </Modal>
  );
}
