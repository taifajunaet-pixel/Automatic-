import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Play,
  RotateCw,
  ShieldAlert,
  SkipForward,
  Terminal,
  X,
} from 'lucide-react';
import type { PipelineConfig, SimulationStepStatus, VideoRelease } from '../types/pipeline';

interface RunnerStepResult {
  id: string;
  name: string;
  status: SimulationStepStatus;
  durationMs: number;
  output: string;
}

interface WorkflowRunResponse {
  ok: boolean;
  exitCode: number;
  pythonVersion: string;
  durationMs: number;
  stdout: string;
  stderr: string;
  steps: RunnerStepResult[];
}

interface SimulationModalProps {
  config: PipelineConfig;
  workflowYaml: string;
  releases: VideoRelease[];
  targetRelease: VideoRelease | null;
  onClose: () => void;
  onSwitchToOAuthAndRetry: () => void;
  onReleasePublished: (releaseId: string, youtubeId: string) => void;
}

export function SimulationModal({
  config,
  workflowYaml,
  releases,
  targetRelease,
  onClose,
  onSwitchToOAuthAndRetry,
  onReleasePublished,
}: SimulationModalProps) {
  const [runMode, setRunMode] = useState<'dry_run' | 'live_check'>(
    config.dryRunFlag ? 'dry_run' : 'live_check'
  );
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<WorkflowRunResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);
  const [publishedLocally, setPublishedLocally] = useState(false);

  const activeReleases = useMemo(
    () =>
      targetRelease
        ? [targetRelease, ...releases.filter((r) => r.id !== targetRelease.id)]
        : releases,
    [releases, targetRelease]
  );

  const executeWorkflowRun = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setPublishedLocally(false);

    try {
      const response = await fetch('/api/workflow/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          workflowYaml,
          releases: activeReleases,
          mode: runMode,
        }),
      });
      const data = (await response.json()) as WorkflowRunResponse;
      setResult(data);
      if (!response.ok && !data.steps) {
        setErrorMsg(data.stderr || `Workflow runner exited with status ${response.status}.`);
      }
    } catch {
      setErrorMsg('Failed to reach /api/workflow/run on the local server.');
    } finally {
      setLoading(false);
    }
  }, [activeReleases, config, runMode, workflowYaml]);

  useEffect(() => {
    executeWorkflowRun();
  }, [executeWorkflowRun]);

  const ghCliCommand = `gh workflow run youtube-upload.yml --ref ${config.triggerBranch || 'main'}`;

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(ghCliCommand);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      setCopiedCli(false);
    }
  };

  const handleConfirmPublishSim = () => {
    if (!targetRelease) return;
    const fakeId = `yt_${targetRelease.id.replace(/[^a-z0-9]/gi, '').slice(-6)}`;
    onReleasePublished(targetRelease.id, fakeId);
    setPublishedLocally(true);
  };

  const hasAuthFailure =
    result?.steps.some((s) => s.id === 'auth' && s.status === 'failed') ?? false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sim-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="sim-modal-title" className="text-base font-semibold text-slate-900">
              Run Workflow — {config.workflowName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              {result?.pythonVersion ?? `Python ${config.pythonVersion}`} · {config.scriptPath || 'upload_script.py'} · {targetRelease ? targetRelease.filePath : 'manifest validation'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workflow runner modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start" role="group" aria-label="Execution mode">
            <button
              type="button"
              onClick={() => setRunMode('live_check')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                runMode === 'live_check'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Live Auth Preflight + Python Run
            </button>
            <button
              type="button"
              onClick={() => setRunMode('dry_run')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                runMode === 'dry_run'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dry-Run Only (--dry-run)
            </button>
          </div>
          <button
            type="button"
            onClick={executeWorkflowRun}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            {loading ? 'Running...' : 'Re-Run Workflow'}
          </button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto bg-slate-950 text-slate-100 flex-1">
          {loading && !result && (
            <div className="flex items-center gap-2.5 py-6 justify-center text-xs text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" aria-hidden="true" />
              Executing Python validation and manifest checks...
            </div>
          )}

          {errorMsg && (
            <div className="border border-red-800 bg-red-950/60 rounded-md p-3 text-xs text-red-200 font-mono" role="alert">
              {errorMsg}
            </div>
          )}

          {result?.steps.map((step) => (
            <div key={step.id} className="border border-slate-800 rounded-md p-3 bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {step.status === 'success' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  {step.status === 'failed' && (
                    <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                  )}
                  {step.status === 'skipped' && (
                    <SkipForward className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-slate-100">{step.name}</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
                  {step.status} · {step.durationMs}ms
                </span>
              </div>
              <pre
                className={`mt-2 text-xs font-mono leading-relaxed whitespace-pre-wrap ${
                  step.status === 'failed' ? 'text-red-300' : 'text-slate-300'
                }`}
              >
                {step.output}
              </pre>
            </div>
          ))}

          {result && (
            <div className="border border-slate-800 rounded-md p-3 bg-black/40 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                  GitHub CLI Remote Dispatch
                </span>
                <button
                  type="button"
                  onClick={handleCopyCli}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  {copiedCli ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      Copy gh command
                    </>
                  )}
                </button>
              </div>
              <code className="block text-xs font-mono text-emerald-300">{ghCliCommand}</code>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 bg-slate-50">
          <span className="text-xs text-slate-600 tabular-nums">
            {loading
              ? 'Running Python workflow checks...'
              : result
                ? `Exit code ${result.exitCode} · Completed in ${result.durationMs}ms`
                : 'Ready'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {!loading && hasAuthFailure && (
              <button
                type="button"
                onClick={onSwitchToOAuthAndRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Switch to OAuth 2.0 &amp; Re-Run
              </button>
            )}
            {!loading &&
              result?.ok &&
              targetRelease &&
              targetRelease.status === 'queued' &&
              !publishedLocally && (
                <button
                  type="button"
                  onClick={handleConfirmPublishSim}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Mark Queued Release Published
                </button>
              )}
            {publishedLocally && (
              <span className="text-xs font-medium text-emerald-700">
                Release marked published
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
