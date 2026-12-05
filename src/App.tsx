import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileCode2,
  GitBranch,
  KeyRound,
  ListVideo,
  Menu,
  Play,
  X,
} from 'lucide-react';
import { AddReleaseModal } from './components/AddReleaseModal';
import { PipelineYamlView } from './components/PipelineYamlView';
import { ReleaseQueueView } from './components/ReleaseQueueView';
import { SecretsGuideView } from './components/SecretsGuideView';
import { SimulationModal } from './components/SimulationModal';
import { UploadScriptView } from './components/UploadScriptView';
import type {
  PipelineConfig,
  VideoRelease,
  WorkflowDiagnostic,
  WorkspaceTab,
} from './types/pipeline';
import {
  auditWorkflowYaml,
  calculateQuotaUsage,
  DEFAULT_PIPELINE_CONFIG,
  generateMetadataJson,
  generatePythonUploadScript,
  generateRequirementsTxt,
  generateWorkflowYaml,
  INITIAL_VIDEO_RELEASES,
  parseWorkflowToConfig,
  RAW_PASTED_MASHED_YAML,
  repairMashedYaml,
} from './utils/pipelineGenerator';

const STORAGE_KEY = 'tubepipe_studio_state_v1';

interface PersistedState {
  config: PipelineConfig;
  rawYamlInput: string;
  releases: VideoRelease[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.config && parsed.rawYamlInput && Array.isArray(parsed.releases)) {
        return {
          config: { ...DEFAULT_PIPELINE_CONFIG, ...parsed.config },
          rawYamlInput: parsed.rawYamlInput,
          releases: parsed.releases,
        };
      }
    }
  } catch {
    // Ignore storage read errors in restricted frames
  }

  const parsedFromSnippet = parseWorkflowToConfig(RAW_PASTED_MASHED_YAML);
  return {
    config: {
      ...DEFAULT_PIPELINE_CONFIG,
      ...parsedFromSnippet,
      enableConcurrencyLock: false,
      enablePipCache: false,
      watchPaths: '',
    },
    rawYamlInput: RAW_PASTED_MASHED_YAML,
    releases: INITIAL_VIDEO_RELEASES,
  };
}

export default function App() {
  const [initialState] = useState<PersistedState>(() => loadInitialState());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('pipeline');
  const [config, setConfig] = useState<PipelineConfig>(initialState.config);
  const [rawYamlInput, setRawYamlInput] = useState<string>(initialState.rawYamlInput);
  const [releases, setReleases] = useState<VideoRelease[]>(initialState.releases);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [simTargetRelease, setSimTargetRelease] = useState<VideoRelease | null | undefined>(
    undefined
  );
  const [bundleFeedback, setBundleFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      const payload: PersistedState = { config, rawYamlInput, releases };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  }, [config, rawYamlInput, releases]);

  const generatedYaml = useMemo(() => generateWorkflowYaml(config), [config]);
  const diagnostics = useMemo(() => auditWorkflowYaml(rawYamlInput), [rawYamlInput]);
  const quota = useMemo(
    () => calculateQuotaUsage(releases, config.uploadThumbnail),
    [releases, config.uploadThumbnail]
  );

  const handleConfigChange = useCallback((patch: Partial<PipelineConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      setRawYamlInput(generateWorkflowYaml(next));
      return next;
    });
  }, []);

  const handleLoadPastedSnippet = useCallback(() => {
    const parsed = parseWorkflowToConfig(RAW_PASTED_MASHED_YAML);
    setRawYamlInput(RAW_PASTED_MASHED_YAML);
    setConfig({
      ...DEFAULT_PIPELINE_CONFIG,
      ...parsed,
      enableConcurrencyLock: false,
      enablePipCache: false,
      watchPaths: '',
    });
  }, []);

  const handleRepairAndSync = useCallback(() => {
    const repaired = repairMashedYaml(rawYamlInput);
    const parsed = parseWorkflowToConfig(repaired);
    setRawYamlInput(repaired);
    setConfig((prev) => ({
      ...prev,
      ...parsed,
    }));
  }, [rawYamlInput]);

  const handleApplyAllFixes = useCallback(() => {
    const nextConfig: PipelineConfig = {
      ...config,
      checkoutVersion: 'v4',
      setupPythonVersion: 'v5',
      pythonVersion: config.pythonVersion === '3.10' ? '3.11' : config.pythonVersion,
      enableConcurrencyLock: true,
      enablePipCache: true,
      authMode: 'oauth_refresh_token',
      watchPaths: config.watchPaths.trim() || 'videos/**, metadata/*.json',
    };
    setConfig(nextConfig);
    setRawYamlInput(generateWorkflowYaml(nextConfig));
  }, [config]);

  const handleApplyDiagnosticFix = useCallback(
    (diagnostic: WorkflowDiagnostic) => {
      if (diagnostic.fixAction === 'repair_yaml') {
        handleRepairAndSync();
        return;
      }

      const patch: Partial<PipelineConfig> = {};
      if (diagnostic.fixAction === 'switch_oauth') patch.authMode = 'oauth_refresh_token';
      if (diagnostic.fixAction === 'upgrade_actions') {
        patch.checkoutVersion = 'v4';
        patch.setupPythonVersion = 'v5';
      }
      if (diagnostic.fixAction === 'enable_concurrency') patch.enableConcurrencyLock = true;
      if (diagnostic.fixAction === 'enable_paths') {
        patch.watchPaths = config.watchPaths.trim() || 'videos/**, metadata/*.json';
      }
      if (diagnostic.fixAction === 'enable_cache') patch.enablePipCache = true;

      handleConfigChange(patch);
    },
    [config.watchPaths, handleConfigChange, handleRepairAndSync]
  );

  const handleDownloadBundle = () => {
    const workflowYaml = generateWorkflowYaml(config);
    const pythonScript = generatePythonUploadScript(config);
    const requirements = generateRequirementsTxt(config);
    const metadataJson = generateMetadataJson(releases);

    const setupScript = `#!/usr/bin/env bash
set -euo pipefail

mkdir -p .github/workflows metadata videos thumbnails

cat <<'EOF' > .github/workflows/youtube-upload.yml
${workflowYaml}
EOF

cat <<'EOF' > ${config.scriptPath || 'upload_script.py'}
${pythonScript}
EOF

cat <<'EOF' > requirements.txt
${requirements}
EOF

cat <<'EOF' > metadata/releases.json
${metadataJson}
EOF

echo "Generated TubePipe Studio files cleanly."
`;

    const blob = new Blob([setupScript], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tube-pipe-setup.sh';
    a.click();
    URL.revokeObjectURL(url);

    setBundleFeedback('Downloaded tube-pipe-setup.sh');
    window.setTimeout(() => setBundleFeedback(null), 2600);
  };

  const handleOpenSimulation = (release?: VideoRelease) => {
    const nextQueued =
      release ?? releases.find((r) => r.status === 'queued') ?? releases[0] ?? null;
    setSimTargetRelease(nextQueued);
  };

  const handleReleasePublished = useCallback((releaseId: string, youtubeId: string) => {
    setReleases((prev) =>
      prev.map((item) =>
        item.id === releaseId
          ? { ...item, status: 'published', progressPct: 100, youtubeId }
          : item
      )
    );
  }, []);

  const navItems: ReadonlyArray<{
    id: WorkspaceTab;
    label: string;
    icon: typeof GitBranch;
    badge?: string;
  }> = [
    {
      id: 'pipeline',
      label: 'Pipeline & YAML',
      icon: GitBranch,
      badge: diagnostics.length > 0 ? String(diagnostics.length) : undefined,
    },
    { id: 'script', label: 'Upload Script', icon: FileCode2 },
    {
      id: 'queue',
      label: 'Release Queue',
      icon: ListVideo,
      badge: String(releases.filter((r) => r.status === 'queued').length),
    },
    { id: 'secrets', label: 'Secrets & Auth', icon: KeyRound },
  ];

  const quotaUsedPct = Math.min(
    100,
    Math.round(((quota.usedUnits + quota.reservedUnits) / quota.dailyLimit) * 100)
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('pipeline');
              }}
              className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <span
                className="w-6 h-6 rounded bg-red-600 text-white inline-flex items-center justify-center text-xs font-bold"
                aria-hidden="true"
              >
                ▶
              </span>
              TubePipe Studio
            </a>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 text-slate-500 hover:text-slate-900 lg:hidden cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${isActive ? 'text-red-600' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    {item.label}
                  </span>
                  {item.badge && item.badge !== '0' && (
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">YouTube Daily Quota</span>
            <span className="font-mono tabular-nums text-slate-600">{quotaUsedPct}%</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-red-600 transition-all duration-150"
              style={{ width: `${quotaUsedPct}%` }}
            />
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {(quota.usedUnits + quota.reservedUnits).toLocaleString()} / {quota.dailyLimit.toLocaleString()} units
            <span aria-hidden="true"> · </span>
            {quota.maxUploadsRemaining} left
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="p-1.5 text-slate-600 hover:text-slate-900 rounded lg:hidden shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-sm font-bold text-slate-900 truncate sm:hidden">
              TubePipe Studio
            </span>
            <div className="hidden sm:flex items-center gap-2 text-sm text-slate-500 min-w-0">
              <span>Pipelines</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {config.workflowName || 'Auto Upload to YouTube'}
              </span>
              <span className="hidden md:inline text-xs font-mono text-slate-400 whitespace-nowrap">
                · {config.triggerBranch} · Python {config.pythonVersion}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {bundleFeedback && (
              <span className="hidden md:inline text-xs font-medium text-emerald-700 whitespace-nowrap">
                {bundleFeedback}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleOpenSimulation()}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sm:hidden">Run</span>
              <span className="hidden sm:inline">Run Workflow</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sm:hidden">Bundle</span>
              <span className="hidden sm:inline">Download Bundle</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto">
          {activeTab === 'pipeline' && (
            <PipelineYamlView
              config={config}
              rawYamlInput={rawYamlInput}
              generatedYaml={generatedYaml}
              diagnostics={diagnostics}
              onRawYamlChange={setRawYamlInput}
              onConfigChange={handleConfigChange}
              onLoadPastedSnippet={handleLoadPastedSnippet}
              onRepairAndSync={handleRepairAndSync}
              onApplyAllFixes={handleApplyAllFixes}
              onApplyDiagnosticFix={handleApplyDiagnosticFix}
            />
          )}

          {activeTab === 'script' && (
            <UploadScriptView
              config={config}
              releases={releases}
              onConfigChange={handleConfigChange}
            />
          )}

          {activeTab === 'queue' && (
            <ReleaseQueueView
              releases={releases}
              quota={quota}
              onOpenAddModal={() => setAddModalOpen(true)}
              onSimulateRelease={(rel) => handleOpenSimulation(rel)}
              onDeleteRelease={(id) =>
                setReleases((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {activeTab === 'secrets' && (
            <SecretsGuideView
              config={config}
              onSwitchToOAuth={() => {
                handleConfigChange({ authMode: 'oauth_refresh_token' });
                setActiveTab('pipeline');
              }}
            />
          )}
        </main>
      </div>

      {addModalOpen && (
        <AddReleaseModal
          defaultPrivacy={config.defaultPrivacy}
          defaultCategoryId={config.categoryId}
          onClose={() => setAddModalOpen(false)}
          onSave={(newRelease) => {
            setReleases((prev) => [newRelease, ...prev]);
            setAddModalOpen(false);
          }}
        />
      )}

      {simTargetRelease !== undefined && (
        <SimulationModal
          config={config}
          workflowYaml={generatedYaml}
          releases={releases}
          targetRelease={simTargetRelease}
          onClose={() => setSimTargetRelease(undefined)}
          onSwitchToOAuthAndRetry={() => {
            handleConfigChange({ authMode: 'oauth_refresh_token' });
          }}
          onReleasePublished={handleReleasePublished}
        />
      )}
    </div>
  );
}
