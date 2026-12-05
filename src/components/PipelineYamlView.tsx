import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { PipelineConfig, WorkflowDiagnostic } from '../types/pipeline';

interface PipelineYamlViewProps {
  config: PipelineConfig;
  rawYamlInput: string;
  generatedYaml: string;
  diagnostics: WorkflowDiagnostic[];
  onRawYamlChange: (nextYaml: string) => void;
  onConfigChange: (patch: Partial<PipelineConfig>) => void;
  onLoadPastedSnippet: () => void;
  onRepairAndSync: () => void;
  onApplyAllFixes: () => void;
  onApplyDiagnosticFix: (diagnostic: WorkflowDiagnostic) => void;
}

export function PipelineYamlView({
  config,
  rawYamlInput,
  generatedYaml,
  diagnostics,
  onRawYamlChange,
  onConfigChange,
  onLoadPastedSnippet,
  onRepairAndSync,
  onApplyAllFixes,
  onApplyDiagnosticFix,
}: PipelineYamlViewProps) {
  const [copiedYaml, setCopiedYaml] = useState(false);

  const handleCopyYaml = async () => {
    try {
      await navigator.clipboard.writeText(generatedYaml);
      setCopiedYaml(true);
      window.setTimeout(() => setCopiedYaml(false), 1800);
    } catch {
      setCopiedYaml(false);
    }
  };

  const handleDownloadYaml = () => {
    const blob = new Blob([generatedYaml], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'youtube-upload.yml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const yamlLines = generatedYaml.split('\n');
  const criticalCount = diagnostics.filter((d) => d.severity === 'critical').length;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              GitHub Actions Workflow Builder
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Paste collapsed or legacy workflow YAML to repair indentation, audit YouTube Data API authentication, and export a hardened CI configuration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onLoadPastedSnippet}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Load Pasted Snippet
            </button>
            <button
              type="button"
              onClick={onRepairAndSync}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              Repair &amp; Sync YAML
            </button>
            {diagnostics.length > 0 && (
              <button
                type="button"
                onClick={onApplyAllFixes}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Apply All Fixes ({diagnostics.length})
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 pt-5">
          <div className="xl:col-span-5 space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="raw-yaml-input" className="text-xs font-semibold text-slate-700">
                  Source Workflow Input
                </label>
                <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                  {rawYamlInput.split(/\r?\n/).length} lines
                </span>
              </div>
              <textarea
                id="raw-yaml-input"
                value={rawYamlInput}
                onChange={(e) => onRawYamlChange(e.target.value)}
                rows={7}
                spellCheck={false}
                placeholder="Paste your .github/workflows/youtube-upload.yml snippet here..."
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">Pipeline Configuration</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="workflow-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Workflow Name
                  </label>
                  <input
                    id="workflow-name"
                    type="text"
                    value={config.workflowName}
                    onChange={(e) => onConfigChange({ workflowName: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  />
                </div>
                <div>
                  <label htmlFor="trigger-branch" className="block text-xs font-medium text-slate-700 mb-1">
                    Push Branch
                  </label>
                  <input
                    id="trigger-branch"
                    type="text"
                    value={config.triggerBranch}
                    onChange={(e) => onConfigChange({ triggerBranch: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="watch-paths" className="block text-xs font-medium text-slate-700 mb-1">
                    Trigger Paths Filter
                  </label>
                  <input
                    id="watch-paths"
                    type="text"
                    value={config.watchPaths}
                    onChange={(e) => onConfigChange({ watchPaths: e.target.value })}
                    placeholder="videos/**, metadata/*.json"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  />
                </div>
                <div>
                  <label htmlFor="script-path" className="block text-xs font-medium text-slate-700 mb-1">
                    Upload Entry Script
                  </label>
                  <input
                    id="script-path"
                    type="text"
                    value={config.scriptPath}
                    onChange={(e) => onConfigChange({ scriptPath: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">Python Runtime</span>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="group" aria-label="Python Runtime">
                  {(['3.10', '3.11', '3.12'] as const).map((ver) => (
                    <button
                      key={ver}
                      type="button"
                      onClick={() => onConfigChange({ pythonVersion: ver })}
                      className={`px-3 py-1.5 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        config.pythonVersion === ver
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Python {ver}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">YouTube API Authentication Mode</span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-label="YouTube API Authentication Mode">
                  <button
                    type="button"
                    onClick={() => onConfigChange({ authMode: 'oauth_refresh_token' })}
                    className={`px-3 py-2 text-left text-xs rounded-md border transition-colors cursor-pointer ${
                      config.authMode === 'oauth_refresh_token'
                        ? 'border-red-600 bg-red-50/60 text-slate-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    OAuth 2.0 Refresh Token
                    <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                      Required for videos.insert
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfigChange({ authMode: 'api_key_legacy' })}
                    className={`px-3 py-2 text-left text-xs rounded-md border transition-colors cursor-pointer ${
                      config.authMode === 'api_key_legacy'
                        ? 'border-amber-600 bg-amber-50/70 text-slate-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Legacy API Key
                    <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                      Read-only (fails upload)
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableConcurrencyLock}
                    onChange={(e) => onConfigChange({ enableConcurrencyLock: e.target.checked })}
                    className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  Concurrency Lock
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enablePipCache}
                    onChange={(e) => onConfigChange({ enablePipCache: e.target.checked })}
                    className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  Enable Pip Cache
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableAiMetadata}
                    onChange={(e) => onConfigChange({ enableAiMetadata: e.target.checked })}
                    className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  AI Metadata Secret Hook
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.dryRunFlag}
                    onChange={(e) => onConfigChange({ dryRunFlag: e.target.checked })}
                    className="rounded border-slate-300 text-red-600 focus:ring-red-600"
                  />
                  Pass --dry-run Flag
                </label>
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-5">
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-800">
                  Workflow Audit &amp; Diagnostics
                </span>
                <span className="text-xs text-slate-600 tabular-nums">
                  {diagnostics.length === 0
                    ? '0 issues detected'
                    : `${diagnostics.length} finding${diagnostics.length === 1 ? '' : 's'} · ${criticalCount} critical`}
                </span>
              </div>

              {diagnostics.length === 0 ? (
                <div className="flex items-center gap-3 px-4 py-3.5 bg-white text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>
                    Nominal configuration: valid YAML indentation, OAuth 2.0 upload credentials, concurrency guard, and pip caching are all enabled.
                  </span>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200 bg-white">
                  {diagnostics.map((diag) => (
                    <li key={diag.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {diag.severity === 'critical' ? (
                          <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : diag.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className={`font-semibold uppercase tracking-wide ${
                                diag.severity === 'critical'
                                  ? 'text-red-700'
                                  : diag.severity === 'warning'
                                    ? 'text-amber-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              {diag.severity}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-semibold text-slate-900">{diag.title}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{diag.detail}</p>
                        </div>
                      </div>
                      {diag.fixLabel && (
                        <button
                          type="button"
                          onClick={() => onApplyDiagnosticFix(diag)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer"
                        >
                          {diag.fixLabel}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-950 text-slate-100">
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs text-slate-300 font-mono truncate">
                  <span>.github/workflows/youtube-upload.yml</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-400 tabular-nums">{yamlLines.length} lines</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyYaml}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedYaml ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        Copy YAML
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadYaml}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download .yml
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-[480px] overflow-y-auto p-4 font-mono text-xs leading-6">
                <table className="w-full border-collapse">
                  <tbody>
                    {yamlLines.map((line, index) => (
                      <tr key={index} className="hover:bg-slate-900/70">
                        <td className="select-none pr-4 text-right text-slate-600 tabular-nums w-8 align-top">
                          {index + 1}
                        </td>
                        <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
