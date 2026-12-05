import type {
  PipelineConfig,
  QuotaSummary,
  SimulationStep,
  VideoRelease,
  WorkflowDiagnostic,
} from '../types/pipeline';

export const YOUTUBE_CATEGORIES: ReadonlyArray<{ id: string; label: string }> = [
  { id: '28', label: 'Science & Technology' },
  { id: '27', label: 'Education' },
  { id: '22', label: 'People & Blogs' },
  { id: '24', label: 'Entertainment' },
  { id: '20', label: 'Gaming' },
  { id: '10', label: 'Music' },
  { id: '26', label: 'Howto & Style' },
];

export const RAW_PASTED_MASHED_YAML =
  "name: Auto Upload to YouTubeon:push:branches: [ main ]jobs:deploy:runs-on: ubuntu-lateststeps:- name: Checkout codeuses: actions/checkout@v3- name: Set up Pythonuses: actions/setup-python@v4with:python-version: '3.10'- name: Install dependenciesrun: pip install google-api-python-client google-auth-oauthlib- name: Run Upload Scriptenv:YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}run: python upload_script.py";

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  workflowName: 'Auto Upload to YouTube',
  triggerBranch: 'main',
  watchPaths: 'videos/**, metadata/*.json',
  pythonVersion: '3.11',
  checkoutVersion: 'v4',
  setupPythonVersion: 'v5',
  enablePipCache: true,
  enableConcurrencyLock: true,
  authMode: 'oauth_refresh_token',
  scriptPath: 'upload_script.py',
  enableAiMetadata: true,
  defaultPrivacy: 'unlisted',
  categoryId: '28',
  chunkSizeMb: 8,
  uploadThumbnail: true,
  dryRunFlag: false,
};

export const INITIAL_VIDEO_RELEASES: VideoRelease[] = [
  {
    id: 'rel-101',
    title: 'Automating YouTube Uploads with GitHub Actions & Python',
    description:
      'Step-by-step walkthrough covering OAuth2 refresh tokens, resumable chunked uploads via google-api-python-client, and automated metadata generation on push to main.',
    tags: ['youtube api', 'github actions', 'python automation', 'cicd', 'devops'],
    filePath: 'videos/2026-12-ep04-github-actions-youtube.mp4',
    thumbnailPath: 'thumbnails/ep04-cover.jpg',
    privacyStatus: 'unlisted',
    categoryId: '28',
    scheduledAt: '2026-12-06T16:00',
    durationSec: 742,
    sizeMb: 418,
    status: 'queued',
    progressPct: 0,
  },
  {
    id: 'rel-102',
    title: 'Resumable Media Uploads Explained: Handling 503 Retries',
    description:
      'Deep dive into chunked MediaFileUpload tolerances, exponential backoff when YouTube Data API v3 returns transient 5xx responses, and daily quota budgeting.',
    tags: ['resumable upload', 'python', 'youtube data api', 'backend'],
    filePath: 'videos/2026-12-ep03-resumable-uploads.mp4',
    thumbnailPath: 'thumbnails/ep03-cover.jpg',
    privacyStatus: 'public',
    categoryId: '28',
    scheduledAt: '',
    durationSec: 518,
    sizeMb: 286,
    status: 'published',
    progressPct: 100,
    youtubeId: 'dQw4w9WgXcQ',
  },
  {
    id: 'rel-103',
    title: 'Fixing 401 Login Required Errors on YouTube API Uploads',
    description:
      'Why static YOUTUBE_API_KEY credentials fail on videos.insert and how to mint a headless OAuth 2.0 refresh token for CI runners.',
    tags: ['oauth2', 'youtube upload', 'troubleshooting'],
    filePath: 'videos/2026-12-ep02-oauth-fix.mp4',
    thumbnailPath: 'thumbnails/ep02-cover.jpg',
    privacyStatus: 'public',
    categoryId: '27',
    scheduledAt: '',
    durationSec: 394,
    sizeMb: 194,
    status: 'published',
    progressPct: 100,
    youtubeId: '9bZkp7q19f0',
  },
];

/**
 * Repairs flattened/single-line pasted GitHub Actions YAML into properly
 * indented, valid multi-line YAML. Preserves already-formatted multi-line YAML.
 */
export function repairMashedYaml(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return '';
  }

  // If the input already has multiple lines with indentation, normalize line endings and trailing spaces.
  const lineCount = trimmed.split(/\r?\n/).length;
  if (lineCount > 4) {
    return trimmed
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+$/, ''))
      .join('\n');
  }

  // Normalize single-line mashed GitHub Actions tokens into structured lines.
  // Use negative lookbehind for [a-zA-Z0-9_-] so substrings like "on:" inside
  // "python-version:" or "runs-on:" and "run:" inside "runs-on:" are never split.
  const s = trimmed
    .replace(/\s+/g, ' ')
    .replace(/(?<!runs-)(?<!versi)(?<!\n)(on:\s*)/g, '\n$1')
    .replace(/(^|\n)(on:)\s*(push:)/g, '$1$2\n  $3')
    .replace(/(push:)\s*(branches:)/g, '$1\n    $2')
    .replace(/(branches:\s*\[[^\]]+\])\s*(paths:)/g, '$1\n    $2')
    .replace(/([^\n])(concurrency:)/g, '$1\n$2')
    .replace(/([^\n])(jobs:)/g, '$1\n$2')
    .replace(/(jobs:)\s*([a-zA-Z0-9_-]+:)/g, '$1\n  $2')
    .replace(/([^\n])(runs-on:)/g, '$1\n    $2')
    .replace(/([^\n])(steps:)/g, '$1\n    $2')
    .replace(/\s*(-\s*name:)/g, '\n      $1')
    .replace(/([^\n])(uses:)/g, '$1\n        $2')
    .replace(/([^\n])(with:)/g, '$1\n        $2')
    .replace(/([^\n])(python-version:)/g, '$1\n          $2')
    .replace(/([^\n])(cache:)/g, '$1\n          $2')
    .replace(/([^\n])(env:)/g, '$1\n        $2')
    .replace(/([^\n])(YOUTUBE_[A-Z0-9_]+:)/g, '$1\n          $2')
    .replace(/([^\n])(AI_[A-Z0-9_]+:)/g, '$1\n          $2')
    .replace(/([^\n])(run:)/g, '$1\n        $2');

  return s
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export function parseWorkflowToConfig(rawInput: string): Partial<PipelineConfig> {
  const normalized = repairMashedYaml(rawInput);
  const parsed: Partial<PipelineConfig> = {};

  const nameMatch = normalized.match(/^name:\s*(.+)$/m);
  if (nameMatch?.[1]) {
    parsed.workflowName = nameMatch[1].trim();
  }

  const branchMatch = normalized.match(/branches:\s*\[\s*([^\]]+)\s*\]/);
  if (branchMatch?.[1]) {
    parsed.triggerBranch = branchMatch[1].split(',')[0].trim();
  }

  const pyMatch = normalized.match(/python-version:\s*['"]?(3\.10|3\.11|3\.12)['"]?/);
  if (pyMatch?.[1]) {
    parsed.pythonVersion = pyMatch[1] as PipelineConfig['pythonVersion'];
  }

  if (normalized.includes('actions/checkout@v4')) {
    parsed.checkoutVersion = 'v4';
  } else if (normalized.includes('actions/checkout@v3')) {
    parsed.checkoutVersion = 'v3';
  }

  if (normalized.includes('actions/setup-python@v5')) {
    parsed.setupPythonVersion = 'v5';
  } else if (normalized.includes('actions/setup-python@v4')) {
    parsed.setupPythonVersion = 'v4';
  }

  parsed.enablePipCache = /cache:\s*['"]?pip['"]?/.test(normalized);
  parsed.enableConcurrencyLock = /^concurrency:/m.test(normalized);

  if (normalized.includes('YOUTUBE_REFRESH_TOKEN')) {
    parsed.authMode = 'oauth_refresh_token';
  } else if (normalized.includes('YOUTUBE_API_KEY')) {
    parsed.authMode = 'api_key_legacy';
  }

  const scriptMatch = normalized.match(/python\s+([a-zA-Z0-9_./-]+\.py)/);
  if (scriptMatch?.[1]) {
    parsed.scriptPath = scriptMatch[1].trim();
  }

  return parsed;
}

export function auditWorkflowYaml(rawInput: string): WorkflowDiagnostic[] {
  const diagnostics: WorkflowDiagnostic[] = [];
  const trimmed = rawInput.trim();
  const lines = trimmed.split(/\r?\n/);

  if (lines.length <= 3 && trimmed.includes('jobs:') && trimmed.includes('steps:')) {
    diagnostics.push({
      id: 'malformed-single-line',
      severity: 'critical',
      title: 'Collapsed Single-Line YAML Syntax',
      detail:
        'GitHub Actions requires strict newline and 2-space indentation. Running this single-line snippet causes a workflow parse error before any job starts.',
      fixAction: 'repair_yaml',
      fixLabel: 'Format YAML',
    });
  }

  if (trimmed.includes('YOUTUBE_API_KEY') && !trimmed.includes('YOUTUBE_REFRESH_TOKEN')) {
    diagnostics.push({
      id: 'api-key-cannot-upload',
      severity: 'critical',
      title: 'YOUTUBE_API_KEY Cannot Upload Videos',
      detail:
        'YouTube Data API v3 rejects API keys on videos.insert with 401 Login Required. Headless CI runners require OAuth 2.0 secrets (CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN).',
      fixAction: 'switch_oauth',
      fixLabel: 'Switch to OAuth2 Secrets',
    });
  }

  if (trimmed.includes('actions/checkout@v3') || trimmed.includes('actions/setup-python@v4')) {
    diagnostics.push({
      id: 'outdated-actions',
      severity: 'warning',
      title: 'Outdated GitHub Action Versions',
      detail:
        'actions/checkout@v3 and setup-python@v4 target legacy runner runtimes. Upgrading to checkout@v4 and setup-python@v5 avoids deprecation warnings.',
      fixAction: 'upgrade_actions',
      fixLabel: 'Upgrade to @v4 / @v5',
    });
  }

  if (!/concurrency:/m.test(trimmed)) {
    diagnostics.push({
      id: 'missing-concurrency',
      severity: 'warning',
      title: 'No Concurrency Guard Configured',
      detail:
        'Rapid pushes to the main branch can launch parallel upload runners and create duplicate videos or quota waste.',
      fixAction: 'enable_concurrency',
      fixLabel: 'Add Concurrency Lock',
    });
  }

  if (!/paths:/m.test(trimmed)) {
    diagnostics.push({
      id: 'missing-paths-filter',
      severity: 'info',
      title: 'Missing Video Path Trigger Filter',
      detail:
        'Without a paths filter, every README or code commit triggers the upload script. Scoping to videos/** saves runner minutes.',
      fixAction: 'enable_paths',
      fixLabel: 'Scope to videos/**',
    });
  }

  if (!/cache:\s*['"]?pip['"]?/m.test(trimmed)) {
    diagnostics.push({
      id: 'missing-pip-cache',
      severity: 'info',
      title: 'Pip Dependency Cache Disabled',
      detail:
        'Enabling cache: pip inside setup-python avoids re-downloading google-api-python-client wheels on every push.',
      fixAction: 'enable_cache',
      fixLabel: 'Enable Pip Cache',
    });
  }

  return diagnostics;
}

export function generateWorkflowYaml(config: PipelineConfig): string {
  const pathList = config.watchPaths
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const lines: string[] = [
    `name: ${config.workflowName || 'Auto Upload to YouTube'}`,
    '',
    'on:',
    '  push:',
    `    branches: [ ${config.triggerBranch || 'main'} ]`,
  ];

  if (pathList.length > 0) {
    lines.push('    paths:');
    for (const p of pathList) {
      lines.push(`      - '${p}'`);
    }
  }
  lines.push('  workflow_dispatch:');

  if (config.enableConcurrencyLock) {
    lines.push(
      '',
      'concurrency:',
      '  group: youtube-upload-${{ github.ref }}',
      '  cancel-in-progress: false'
    );
  }

  lines.push(
    '',
    'jobs:',
    '  deploy:',
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - name: Checkout code',
    `        uses: actions/checkout@${config.checkoutVersion}`,
    '',
    '      - name: Set up Python',
    `        uses: actions/setup-python@${config.setupPythonVersion}`,
    '        with:',
    `          python-version: '${config.pythonVersion}'`
  );

  if (config.enablePipCache) {
    lines.push("          cache: 'pip'");
  }

  lines.push(
    '',
    '      - name: Install dependencies',
    '        run: pip install -r requirements.txt',
    '',
    '      - name: Run Upload Script',
    '        env:'
  );

  if (config.authMode === 'oauth_refresh_token') {
    lines.push(
      '          YOUTUBE_CLIENT_ID: ${{ secrets.YOUTUBE_CLIENT_ID }}',
      '          YOUTUBE_CLIENT_SECRET: ${{ secrets.YOUTUBE_CLIENT_SECRET }}',
      '          YOUTUBE_REFRESH_TOKEN: ${{ secrets.YOUTUBE_REFRESH_TOKEN }}'
    );
  } else {
    lines.push('          YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}');
  }

  if (config.enableAiMetadata) {
    lines.push('          AI_METADATA_API_KEY: ${{ secrets.AI_METADATA_API_KEY }}');
  }

  const dryRunSuffix = config.dryRunFlag ? ' --dry-run' : '';
  lines.push(`        run: python ${config.scriptPath || 'upload_script.py'}${dryRunSuffix}`);

  return lines.join('\n');
}

export function generatePythonUploadScript(config: PipelineConfig): string {
  const chunkBytes = `${config.chunkSizeMb} * 1024 * 1024`;
  const authBlock =
    config.authMode === 'oauth_refresh_token'
      ? `def build_youtube_client():
    creds = Credentials(
        token=None,
        refresh_token=os.environ["YOUTUBE_REFRESH_TOKEN"],
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["YOUTUBE_CLIENT_ID"],
        client_secret=os.environ["YOUTUBE_CLIENT_SECRET"],
        scopes=SCOPES,
    )
    creds.refresh(Request())
    return build("youtube", "v3", credentials=creds)`
      : `def build_youtube_client():
    # WARNING: API keys only authorize read-only public calls and will fail on videos.insert.
    api_key = os.environ["YOUTUBE_API_KEY"]
    return build("youtube", "v3", developerKey=api_key)`;

  const importsBlock =
    config.authMode === 'oauth_refresh_token'
      ? `from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials`
      : `# Switch pipeline Auth Mode to OAuth 2.0 Refresh Token for production uploads`;

  const thumbnailBlock = config.uploadThumbnail
    ? `
    thumb_path = release.get("thumbnailPath")
    if thumb_path and Path(thumb_path).exists():
        youtube.thumbnails().set(
            videoId=video_id,
            media_body=MediaFileUpload(thumb_path, mimetype="image/jpeg"),
        ).execute()
        print(f"Uploaded thumbnail for {video_id}")`
    : '';

  return `import argparse
import json
import os
import time
from pathlib import Path

${importsBlock}
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]
RETRIABLE_STATUS_CODES = {500, 502, 503, 504}
CHUNK_SIZE = ${chunkBytes}


${authBlock}


def resumable_upload(insert_request, max_retries: int = 5) -> str:
    response = None
    retry = 0
    while response is None:
        try:
            status, response = insert_request.next_chunk()
            if status:
                print(f"Upload progress: {int(status.progress() * 100)}%")
        except HttpError as err:
            if err.resp.status in RETRIABLE_STATUS_CODES and retry < max_retries:
                retry += 1
                sleep_seconds = min(2 ** retry, 32)
                print(f"Transient HTTP {err.resp.status}; retrying in {sleep_seconds}s...")
                time.sleep(sleep_seconds)
            else:
                raise
    return response["id"]


def upload_release(youtube, release: dict, dry_run: bool = False) -> None:
    video_path = Path(release["filePath"])
    body = {
        "snippet": {
            "title": release["title"][:100],
            "description": release.get("description", "")[:5000],
            "tags": release.get("tags", []),
            "categoryId": release.get("categoryId", "${config.categoryId}"),
        },
        "status": {
            "privacyStatus": release.get("privacyStatus", "${config.defaultPrivacy}"),
            "selfDeclaredMadeForKids": False,
        },
    }

    if release.get("scheduledAt") and body["status"]["privacyStatus"] == "private":
        body["status"]["publishAt"] = release["scheduledAt"]

    if dry_run:
        file_state = "found" if video_path.exists() else "pending-binary"
        print(f"[DRY RUN] Verified payload for: {body['snippet']['title']} (file={video_path}, status={file_state})")
        return

    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

    media = MediaFileUpload(
        str(video_path),
        chunksize=CHUNK_SIZE,
        resumable=True,
        mimetype="video/mp4",
    )
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)
    video_id = resumable_upload(request)
    print(f"Published video ID: {video_id}")${thumbnailBlock}


def main() -> None:
    parser = argparse.ArgumentParser(description="Automated YouTube CI Uploader")
    parser.add_argument("--manifest", default="metadata/releases.json")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    releases = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    pending = [item for item in releases if item.get("status") == "queued"]
    if not pending:
        print("No queued releases found in manifest.")
        return

    youtube = None if args.dry_run else build_youtube_client()
    for release in pending:
        upload_release(youtube, release, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
`;
}

export function generateRequirementsTxt(config: PipelineConfig): string {
  const base = ['google-api-python-client>=2.140.0', 'google-auth-oauthlib>=1.2.1', 'google-auth-httplib2>=0.2.0'];
  if (config.enableAiMetadata) {
    base.push('google-genai>=1.0.0');
  }
  return base.join('\n') + '\n';
}

export function generateMetadataJson(releases: VideoRelease[]): string {
  const payload = releases.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    tags: r.tags,
    filePath: r.filePath,
    thumbnailPath: r.thumbnailPath,
    privacyStatus: r.privacyStatus,
    categoryId: r.categoryId,
    scheduledAt: r.scheduledAt ? `${r.scheduledAt}:00Z` : null,
    status: r.status,
  }));
  return JSON.stringify(payload, null, 2) + '\n';
}

export function validateVideoRelease(release: Pick<VideoRelease, 'title' | 'description' | 'tags' | 'filePath' | 'privacyStatus'>): {
  valid: boolean;
  errors: string[];
  tagCharCount: number;
} {
  const errors: string[] = [];
  const trimmedTitle = release.title.trim();

  if (!trimmedTitle) {
    errors.push('Video title is required.');
  } else if (trimmedTitle.length > 100) {
    errors.push(`Title exceeds 100 characters (${trimmedTitle.length}/100).`);
  }

  if (release.description.length > 5000) {
    errors.push(`Description exceeds 5,000 characters (${release.description.length}/5000).`);
  }

  const tagCharCount = release.tags.join(',').length;
  if (tagCharCount > 500) {
    errors.push(`Combined tags exceed 500 characters (${tagCharCount}/500).`);
  }

  if (!release.filePath.trim()) {
    errors.push('Video file path is required (e.g., videos/episode.mp4).');
  } else if (!/\.(mp4|mov|mkv|webm)$/i.test(release.filePath.trim())) {
    errors.push('File path must end with .mp4, .mov, .mkv, or .webm.');
  }

  if (!['private', 'unlisted', 'public'].includes(release.privacyStatus)) {
    errors.push('Invalid privacy status.');
  }

  return {
    valid: errors.length === 0,
    errors,
    tagCharCount,
  };
}

export function calculateQuotaUsage(releases: VideoRelease[], includeThumbnail = true): QuotaSummary {
  const unitsPerUpload = includeThumbnail ? 1650 : 1600;
  const dailyLimit = 10000;
  const publishedCount = releases.filter((r) => r.status === 'published').length;
  const queuedCount = releases.filter((r) => r.status === 'queued' || r.status === 'validating' || r.status === 'uploading').length;
  const usedUnits = publishedCount * unitsPerUpload;
  const reservedUnits = queuedCount * unitsPerUpload;
  const remainingUnits = Math.max(0, dailyLimit - usedUnits - reservedUnits);

  return {
    unitsPerUpload,
    usedUnits,
    reservedUnits,
    dailyLimit,
    remainingUnits,
    maxUploadsRemaining: Math.floor(remainingUnits / unitsPerUpload),
  };
}

export function buildSimulationSteps(
  config: PipelineConfig,
  targetRelease: VideoRelease | null
): SimulationStep[] {
  const targetTitle = targetRelease?.title ?? 'videos/demo-release.mp4';
  const authFails = config.authMode === 'api_key_legacy' && !config.dryRunFlag;

  return [
    {
      id: 'checkout',
      name: `actions/checkout@${config.checkoutVersion}`,
      status: 'pending',
      durationMs: 350,
      output: `Fetching repository branch '${config.triggerBranch}' and media manifest...`,
    },
    {
      id: 'python',
      name: `actions/setup-python@${config.setupPythonVersion} (${config.pythonVersion})`,
      status: 'pending',
      durationMs: 420,
      output: config.enablePipCache
        ? `Python ${config.pythonVersion} ready · Restored pip cache key 'pip-ubuntu-latest'.`
        : `Python ${config.pythonVersion} ready · Cold pip environment.`,
    },
    {
      id: 'deps',
      name: 'Install google-api-python-client',
      status: 'pending',
      durationMs: 480,
      output: 'Successfully installed google-api-python-client google-auth-oauthlib google-auth-httplib2.',
    },
    {
      id: 'auth',
      name: config.authMode === 'oauth_refresh_token' ? 'Exchange OAuth2 Refresh Token' : 'Validate YOUTUBE_API_KEY',
      status: 'pending',
      durationMs: 380,
      output: authFails
        ? 'HttpError 401: Request is missing required OAuth 2.0 user credentials. API keys cannot execute videos.insert.'
        : config.dryRunFlag
          ? '[DRY RUN] Skipped live OAuth token exchange; validated schema locally.'
          : 'Exchanged YOUTUBE_REFRESH_TOKEN via oauth2.googleapis.com/token (scope: youtube.upload).',
    },
    {
      id: 'upload',
      name: `Run ${config.scriptPath || 'upload_script.py'}`,
      status: authFails ? 'skipped' : 'pending',
      durationMs: 650,
      output: authFails
        ? 'Step skipped due to authentication failure in previous stage.'
        : config.dryRunFlag
          ? `[DRY RUN] Validated metadata payload for "${targetTitle}" (0 quota units consumed).`
          : `Resumable upload (${config.chunkSizeMb} MB chunks) completed for "${targetTitle}" -> Video ID: yt_${(targetRelease?.id ?? 'demo').replace(/[^a-z0-9]/gi, '').slice(-6)}`,
    },
  ];
}
