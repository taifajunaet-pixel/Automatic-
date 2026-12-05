import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Loader2, Play, ShieldAlert, SkipForward, X } from 'lucide-react';
import type { PipelineConfig, SimulationStep, VideoRelease } from '../types/pipeline';
import { buildSimulationSteps } from '../utils/pipelineGenerator';

interface SimulationModalProps {
  config: PipelineConfig;
  targetRelease: VideoRelease | null;
  onClose: () => void;
  onSwitchToOAuthAndRetry: () => void;
  onReleasePublished: (releaseId: string, youtubeId: string) => void;
}

export function SimulationModal({
  config,
  targetRelease,
  onClose,
  onSwitchToOAuthAndRetry,
  onReleasePublished,
}: SimulationModalProps) {
  const [steps, setSteps] = useState<SimulationStep[]>(() =>
    buildSimulationSteps(config, targetRelease)
  );
  const [running, setRunning] = useState(true);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const initial = buildSimulationSteps(config, targetRelease);
    setSteps(initial);
    setRunning(true);
    setCompleted(false);

    let cancelled = false;

    const runSequence = async () => {
      for (let i = 0; i < initial.length; i += 1) {
        if (cancelled) return;
        const step = initial[i];
        if (step.status === 'skipped') {
          continue;
        }

        setSteps((prev) =>
          prev.map((s, idx) => (idx === i ? { ...s, status: 'running' } : s))
        );

        await new Promise((resolve) => window.setTimeout(resolve, 260));
        if (cancelled) return;

        const isAuthFailure =
          step.id === 'auth' && config.authMode === 'api_key_legacy' && !config.dryRunFlag;

        setSteps((prev) =>
          prev.map((s, idx) =>
            idx === i ? { ...s, status: isAuthFailure ? 'failed' : 'success' } : s
          )
        );

        if (isAuthFailure) {
          setRunning(false);
          setCompleted(true);
          return;
        }
      }

      if (!cancelled) {
        setRunning(false);
        setCompleted(true);
        if (targetRelease && !config.dryRunFlag && config.authMode === 'oauth_refresh_token') {
          const fakeId = `yt_${targetRelease.id.replace(/[^a-z0-9]/gi, '').slice(-6)}`;
          onReleasePublished(targetRelease.id, fakeId);
        }
      }
    };

    runSequence();
    return () => {
      cancelled = true;
    };
  }, [config, targetRelease, onReleasePublished]);

  const hasFailure = steps.some((s) => s.status === 'failed');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sim-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 id="sim-modal-title" className="text-base font-semibold text-slate-900">
              CI Runner Simulation — {config.workflowName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              ubuntu-latest · Python {config.pythonVersion} · {targetRelease ? targetRelease.filePath : 'manifest dry-run'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulation modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto bg-slate-950 text-slate-100">
          {steps.map((step) => (
            <div key={step.id} className="border border-slate-800 rounded-md p-3 bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {step.status === 'running' && (
                    <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" aria-hidden="true" />
                  )}
                  {step.status === 'success' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  {step.status === 'failed' && (
                    <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                  )}
                  {step.status === 'skipped' && (
                    <SkipForward className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  {step.status === 'pending' && (
                    <Circle className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  )}
                  <span className="text-slate-100">{step.name}</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400 capitalize tabular-nums">
                  {step.status}
                </span>
              </div>
              <p
                className={`mt-2 text-xs font-mono leading-relaxed ${
                  step.status === 'failed' ? 'text-red-300' : 'text-slate-300'
                }`}
              >
                {step.output}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200 bg-slate-50">
          <span className="text-xs text-slate-600">
            {running
              ? 'Executing workflow steps...'
              : hasFailure
                ? 'Run failed on authentication step.'
                : config.dryRunFlag
                  ? 'Dry-run verification completed cleanly.'
                  : 'Simulated upload completed and release marked published.'}
          </span>
          <div className="flex items-center gap-2">
            {completed && hasFailure && (
              <button
                type="button"
                onClick={onSwitchToOAuthAndRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Switch to OAuth 2.0 &amp; Retry
              </button>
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
