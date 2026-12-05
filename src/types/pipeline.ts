export type PrivacyStatus = 'private' | 'unlisted' | 'public';

export type AuthMode = 'oauth_refresh_token' | 'api_key_legacy';

export type WorkspaceTab = 'pipeline' | 'script' | 'queue' | 'secrets';

export type CodeArtifactTab = 'workflow' | 'python' | 'requirements' | 'metadata';

export interface PipelineConfig {
  workflowName: string;
  triggerBranch: string;
  watchPaths: string;
  pythonVersion: '3.10' | '3.11' | '3.12';
  checkoutVersion: 'v3' | 'v4';
  setupPythonVersion: 'v4' | 'v5';
  enablePipCache: boolean;
  enableConcurrencyLock: boolean;
  authMode: AuthMode;
  scriptPath: string;
  enableAiMetadata: boolean;
  defaultPrivacy: PrivacyStatus;
  categoryId: string;
  chunkSizeMb: number;
  uploadThumbnail: boolean;
  dryRunFlag: boolean;
}

export type DiagnosticSeverity = 'critical' | 'warning' | 'info';

export interface WorkflowDiagnostic {
  id: string;
  severity: DiagnosticSeverity;
  title: string;
  detail: string;
  fixAction?: 'repair_yaml' | 'switch_oauth' | 'upgrade_actions' | 'enable_concurrency' | 'enable_paths' | 'enable_cache';
  fixLabel?: string;
}

export type ReleaseStatus = 'queued' | 'validating' | 'uploading' | 'published' | 'failed';

export interface VideoRelease {
  id: string;
  title: string;
  description: string;
  tags: string[];
  filePath: string;
  thumbnailPath: string;
  privacyStatus: PrivacyStatus;
  categoryId: string;
  scheduledAt: string;
  durationSec: number;
  sizeMb: number;
  status: ReleaseStatus;
  progressPct: number;
  youtubeId?: string;
  errorMessage?: string;
}

export type SimulationStepStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped';

export interface SimulationStep {
  id: string;
  name: string;
  status: SimulationStepStatus;
  durationMs: number;
  output: string;
}

export interface QuotaSummary {
  unitsPerUpload: number;
  usedUnits: number;
  reservedUnits: number;
  dailyLimit: number;
  remainingUnits: number;
  maxUploadsRemaining: number;
}
