import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { PrivacyStatus, VideoRelease } from '../types/pipeline';
import { validateVideoRelease, YOUTUBE_CATEGORIES } from '../utils/pipelineGenerator';

interface AddReleaseModalProps {
  defaultPrivacy: PrivacyStatus;
  defaultCategoryId: string;
  onClose: () => void;
  onSave: (release: VideoRelease) => void;
}

export function AddReleaseModal({
  defaultPrivacy,
  defaultCategoryId,
  onClose,
  onSave,
}: AddReleaseModalProps) {
  const [title, setTitle] = useState('');
  const [filePath, setFilePath] = useState('videos/ep05-new-release.mp4');
  const [thumbnailPath, setThumbnailPath] = useState('thumbnails/ep05-cover.jpg');
  const [privacyStatus, setPrivacyStatus] = useState<PrivacyStatus>(defaultPrivacy);
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [scheduledAt, setScheduledAt] = useState('');
  const [tagsRaw, setTagsRaw] = useState('youtube automation, python, github actions');
  const [description, setDescription] = useState('');
  const [sizeMb, setSizeMb] = useState(320);

  const [aiTopic, setAiTopic] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const parsedTags = tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const tagCharCount = parsedTags.join(',').length;

  const handleDraftWithAi = async () => {
    setAiError(null);
    if (!aiTopic.trim()) {
      setAiError('Enter a brief video topic first to draft metadata.');
      return;
    }

    setAiLoading(true);
    try {
      const response = await fetch('/api/ai/metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic.trim(),
          filePath: filePath.trim(),
        }),
      });
      const data = (await response.json()) as {
        title?: string;
        description?: string;
        tags?: string[];
        error?: string;
      };

      if (!response.ok) {
        setAiError(data.error || `Request failed with status ${response.status}.`);
        return;
      }

      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (Array.isArray(data.tags) && data.tags.length > 0) {
        setTagsRaw(data.tags.join(', '));
      }
      setValidationErrors([]);
    } catch {
      setAiError('Network error reaching /api/ai/metadata.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateVideoRelease({
      title,
      description,
      tags: parsedTags,
      filePath,
      privacyStatus,
    });

    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }

    const newRelease: VideoRelease = {
      id: `rel-${Date.now().toString().slice(-4)}`,
      title: title.trim(),
      description: description.trim(),
      tags: parsedTags,
      filePath: filePath.trim(),
      thumbnailPath: thumbnailPath.trim(),
      privacyStatus,
      categoryId,
      scheduledAt,
      durationSec: 600,
      sizeMb: Number(sizeMb) || 250,
      status: 'queued',
      progressPct: 0,
    };

    onSave(newRelease);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-release-heading"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 id="add-release-heading" className="text-base font-semibold text-slate-900">
            Queue Video Release
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close queue video modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="ai-topic-input" className="text-xs font-semibold text-slate-800">
                AI Metadata Draft (Server-Side Gemini)
              </label>
              <span className="text-xs text-slate-500">Populates title, description, and tags</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="ai-topic-input"
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g., Building a Python CLI that uploads 4K videos to YouTube via GitHub Actions"
                className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
              <button
                type="button"
                onClick={handleDraftWithAi}
                disabled={aiLoading}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {aiLoading ? 'Drafting...' : 'Draft Metadata'}
              </button>
            </div>
            {aiError && (
              <p className="text-xs text-red-700" role="alert">
                {aiError}
              </p>
            )}
          </div>

          {validationErrors.length > 0 && (
            <div className="border border-red-200 bg-red-50 rounded-md p-3 text-xs text-red-800 space-y-1" role="alert">
              {validationErrors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="release-title" className="text-xs font-medium text-slate-700">
                Video Title
              </label>
              <span className={`text-xs tabular-nums ${title.length > 100 ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                {title.length} / 100
              </span>
            </div>
            <input
              id="release-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Automating YouTube Uploads on Push to Main"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="release-file-path" className="block text-xs font-medium text-slate-700 mb-1">
                Repository Video File Path
              </label>
              <input
                id="release-file-path"
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
            </div>
            <div>
              <label htmlFor="release-thumb-path" className="block text-xs font-medium text-slate-700 mb-1">
                Thumbnail Path (Optional)
              </label>
              <input
                id="release-thumb-path"
                type="text"
                value={thumbnailPath}
                onChange={(e) => setThumbnailPath(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="release-privacy" className="block text-xs font-medium text-slate-700 mb-1">
                Privacy Status
              </label>
              <select
                id="release-privacy"
                value={privacyStatus}
                onChange={(e) => setPrivacyStatus(e.target.value as PrivacyStatus)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              >
                <option value="private">Private</option>
                <option value="unlisted">Unlisted</option>
                <option value="public">Public</option>
              </select>
            </div>
            <div>
              <label htmlFor="release-category" className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                id="release-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              >
                {YOUTUBE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="release-size" className="block text-xs font-medium text-slate-700 mb-1">
                File Size (MB)
              </label>
              <input
                id="release-size"
                type="number"
                min={1}
                max={256000}
                value={sizeMb}
                onChange={(e) => setSizeMb(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="release-schedule" className="block text-xs font-medium text-slate-700 mb-1">
              Scheduled Publish Time (Requires Private status)
            </label>
            <input
              id="release-schedule"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="release-tags" className="text-xs font-medium text-slate-700">
                Tags (comma-separated)
              </label>
              <span className={`text-xs tabular-nums ${tagCharCount > 500 ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
                {tagCharCount} / 500 chars
              </span>
            </div>
            <input
              id="release-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="release-description" className="text-xs font-medium text-slate-700">
                Description
              </label>
              <span className="text-xs text-slate-500 tabular-nums">
                {description.length} / 5000
              </span>
            </div>
            <textarea
              id="release-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Video summary, repository links, and chapter markers..."
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors cursor-pointer"
            >
              Add to Release Queue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
