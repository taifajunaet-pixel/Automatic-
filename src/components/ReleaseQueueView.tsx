import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  Plus,
  Search,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import type { QuotaSummary, ReleaseStatus, VideoRelease } from '../types/pipeline';

interface ReleaseQueueViewProps {
  releases: VideoRelease[];
  quota: QuotaSummary;
  onOpenAddModal: () => void;
  onSimulateRelease: (release: VideoRelease) => void;
  onDeleteRelease: (id: string) => void;
}

export function ReleaseQueueView({
  releases,
  quota,
  onOpenAddModal,
  onSimulateRelease,
  onDeleteRelease,
}: ReleaseQueueViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReleaseStatus>('all');

  const filteredReleases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return releases.filter((item) => {
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.filePath.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [releases, searchQuery, statusFilter]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              Release Queue &amp; Quota Budget
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage video payloads in <span className="font-mono text-xs text-slate-800">metadata/releases.json</span> and monitor daily YouTube Data API v3 quota usage.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Queue Video Release
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Daily API Quota</div>
            <div className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
              {quota.dailyLimit.toLocaleString()} units
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Published Consumption</div>
            <div className="text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
              {quota.usedUnits.toLocaleString()} units
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Queued Reservation</div>
            <div className="text-lg font-semibold text-amber-700 tabular-nums mt-0.5">
              {quota.reservedUnits.toLocaleString()} units
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Remaining Headroom</div>
            <div className="text-lg font-semibold text-emerald-700 tabular-nums mt-0.5">
              {quota.remainingUnits.toLocaleString()} ({quota.maxUploadsRemaining} uploads)
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search releases by title, path, or tag"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, path, or tag..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="group" aria-label="Filter releases by status">
            {(['all', 'queued', 'published', 'failed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {filteredReleases.length === 0 ? (
          <div className="border border-dashed border-slate-300 rounded-md py-10 px-4 text-center">
            <UploadCloud className="w-7 h-7 text-slate-400 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900">No video releases match the current view</p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your search filter or queue a new MP4 release for automated YouTube publishing.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {(searchQuery || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddModal}
                className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
              >
                Queue Video Release
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Release &amp; Source Path</th>
                  <th className="py-2.5 px-3">Visibility</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Duration</th>
                  <th className="py-2.5 px-3 text-right">Size</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredReleases.map((release) => (
                  <tr key={release.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 max-w-md">
                      <div className="font-medium text-slate-900 truncate">{release.title}</div>
                      <div className="text-xs text-slate-500 font-mono truncate mt-0.5">
                        {release.filePath}
                        {release.tags.length > 0 && (
                          <span className="font-sans text-slate-400">
                            {' '}· {release.tags.slice(0, 3).join(', ')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 capitalize whitespace-nowrap">
                      {release.privacyStatus}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {release.status === 'published' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Published
                          {release.youtubeId && (
                            <span className="font-mono text-slate-500">({release.youtubeId})</span>
                          )}
                        </span>
                      ) : release.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          Queued
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 text-right tabular-nums font-mono whitespace-nowrap">
                      {formatDuration(release.durationSec)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 text-right tabular-nums font-mono whitespace-nowrap">
                      {release.sizeMb} MB
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {release.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() => onSimulateRelease(release)}
                            aria-label={`Simulate upload for ${release.title}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            Run
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRelease(release.id)}
                          aria-label={`Remove ${release.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
