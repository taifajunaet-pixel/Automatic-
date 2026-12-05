import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { CodeArtifactTab, PipelineConfig, PrivacyStatus, VideoRelease } from '../types/pipeline';
import {
  generateMetadataJson,
  generatePythonUploadScript,
  generateRequirementsTxt,
  generateWorkflowYaml,
  YOUTUBE_CATEGORIES,
} from '../utils/pipelineGenerator';

interface UploadScriptViewProps {
  config: PipelineConfig;
  releases: VideoRelease[];
  onConfigChange: (patch: Partial<PipelineConfig>) => void;
}

export function UploadScriptView({ config, releases, onConfigChange }: UploadScriptViewProps) {
  const [activeArtifact, setActiveArtifact] = useState<CodeArtifactTab>('python');
  const [copied, setCopied] = useState(false);

  const artifacts: Record<
    CodeArtifactTab,
    { label: string; filename: string; content: string; note: string }
  > = {
    python: {
      label: 'upload_script.py',
      filename: config.scriptPath || 'upload_script.py',
      content: generatePythonUploadScript(config),
      note: 'Resumable MediaFileUpload with exponential backoff retries and OAuth2 refresh flow.',
    },
    requirements: {
      label: 'requirements.txt',
      filename: 'requirements.txt',
      content: generateRequirementsTxt(config),
      note: 'Pinned Python dependencies installed in the GitHub Actions runner.',
    },
    metadata: {
      label: 'metadata/releases.json',
      filename: 'releases.json',
      content: generateMetadataJson(releases),
      note: 'Synced from your Release Queue; commit alongside your video files.',
    },
    workflow: {
      label: 'youtube-upload.yml',
      filename: 'youtube-upload.yml',
      content: generateWorkflowYaml(config),
      note: 'Workflow file placed under .github/workflows/youtube-upload.yml.',
    },
  };

  const current = artifacts[activeArtifact];
  const lines = current.content.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([current.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = current.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="pb-4 border-b border-slate-200">
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Python Upload Script &amp; Manifests
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure chunked resumable upload parameters, default privacy, and inspect the generated Python runner files.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-5 border-b border-slate-200">
          <div>
            <label htmlFor="chunk-size" className="block text-xs font-medium text-slate-700 mb-1">
              Resumable Chunk Size
            </label>
            <select
              id="chunk-size"
              value={config.chunkSizeMb}
              onChange={(e) => onConfigChange({ chunkSizeMb: Number(e.target.value) })}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            >
              <option value={4}>4 MB (Low memory)</option>
              <option value={8}>8 MB (Balanced)</option>
              <option value={16}>16 MB (Fast fiber)</option>
              <option value={32}>32 MB (Large 4K files)</option>
            </select>
          </div>

          <div>
            <label htmlFor="default-privacy" className="block text-xs font-medium text-slate-700 mb-1">
              Default Privacy Status
            </label>
            <select
              id="default-privacy"
              value={config.defaultPrivacy}
              onChange={(e) => onConfigChange({ defaultPrivacy: e.target.value as PrivacyStatus })}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            >
              <option value="private">Private (for scheduled publishAt)</option>
              <option value="unlisted">Unlisted (team review link)</option>
              <option value="public">Public (immediate publish)</option>
            </select>
          </div>

          <div>
            <label htmlFor="default-category" className="block text-xs font-medium text-slate-700 mb-1">
              Default YouTube Category
            </label>
            <select
              id="default-category"
              value={config.categoryId}
              onChange={(e) => onConfigChange({ categoryId: e.target.value })}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            >
              {YOUTUBE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.id} · {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={config.uploadThumbnail}
                onChange={(e) => onConfigChange({ uploadThumbnail: e.target.checked })}
                className="rounded border-slate-300 text-red-600 focus:ring-red-600"
              />
              Upload Custom Thumbnail (+50 quota units)
            </label>
          </div>
        </div>

        <div className="pt-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md" role="tablist" aria-label="Generated repository files">
              {(['python', 'requirements', 'metadata', 'workflow'] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={activeArtifact === tabKey}
                  onClick={() => setActiveArtifact(tabKey)}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeArtifact === tabKey
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {artifacts[tabKey].label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">{current.note}</p>
          </div>

          <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-950 text-slate-100">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-mono truncate">
                <span>{current.filename}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-400 tabular-nums">{lines.length} lines</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy File
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download
                </button>
              </div>
            </div>
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto p-4 font-mono text-xs leading-6">
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, idx) => (
                    <tr key={idx} className="hover:bg-slate-900/70">
                      <td className="select-none pr-4 text-right text-slate-600 tabular-nums w-8 align-top">
                        {idx + 1}
                      </td>
                      <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
