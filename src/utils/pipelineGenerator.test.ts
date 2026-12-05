import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditWorkflowYaml,
  buildSimulationSteps,
  calculateQuotaUsage,
  DEFAULT_PIPELINE_CONFIG,
  generatePythonUploadScript,
  generateWorkflowYaml,
  INITIAL_VIDEO_RELEASES,
  parseWorkflowToConfig,
  RAW_PASTED_MASHED_YAML,
  repairMashedYaml,
  validateVideoRelease,
} from './pipelineGenerator';

test('repairMashedYaml expands flattened GitHub Actions YAML into valid multi-line YAML', () => {
  const repaired = repairMashedYaml(RAW_PASTED_MASHED_YAML);
  assert.ok(repaired.includes('name: Auto Upload to YouTube\non:\n  push:\n    branches: [ main ]'));
  assert.ok(repaired.includes('jobs:\n  deploy:\n    runs-on: ubuntu-latest'));
  assert.ok(repaired.includes('YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}'));
  assert.ok(repaired.includes('run: python upload_script.py'));
});

test('parseWorkflowToConfig extracts fields from mashed workflow input', () => {
  const parsed = parseWorkflowToConfig(RAW_PASTED_MASHED_YAML);
  assert.equal(parsed.workflowName, 'Auto Upload to YouTube');
  assert.equal(parsed.triggerBranch, 'main');
  assert.equal(parsed.pythonVersion, '3.10');
  assert.equal(parsed.checkoutVersion, 'v3');
  assert.equal(parsed.setupPythonVersion, 'v4');
  assert.equal(parsed.authMode, 'api_key_legacy');
  assert.equal(parsed.scriptPath, 'upload_script.py');
});

test('auditWorkflowYaml flags collapsed YAML, YOUTUBE_API_KEY upload pitfall, and missing concurrency', () => {
  const diagnostics = auditWorkflowYaml(RAW_PASTED_MASHED_YAML);
  const ids = diagnostics.map((d) => d.id);
  assert.ok(ids.includes('malformed-single-line'));
  assert.ok(ids.includes('api-key-cannot-upload'));
  assert.ok(ids.includes('outdated-actions'));
  assert.ok(ids.includes('missing-concurrency'));
});

test('generateWorkflowYaml outputs clean OAuth2 workflow when configured', () => {
  const yaml = generateWorkflowYaml(DEFAULT_PIPELINE_CONFIG);
  assert.ok(yaml.includes('uses: actions/checkout@v4'));
  assert.ok(yaml.includes('uses: actions/setup-python@v5'));
  assert.ok(yaml.includes('YOUTUBE_REFRESH_TOKEN: ${{ secrets.YOUTUBE_REFRESH_TOKEN }}'));
  assert.ok(!yaml.includes('YOUTUBE_API_KEY'));
  assert.ok(yaml.includes('concurrency:'));
});

test('generatePythonUploadScript builds resumable upload code with OAuth refresh token', () => {
  const py = generatePythonUploadScript(DEFAULT_PIPELINE_CONFIG);
  assert.ok(py.includes('MediaFileUpload'));
  assert.ok(py.includes('CHUNK_SIZE = 8 * 1024 * 1024'));
  assert.ok(py.includes('YOUTUBE_REFRESH_TOKEN'));
  assert.ok(py.includes('youtube.thumbnails().set'));
  assert.ok(py.indexOf('if dry_run:') < py.indexOf('raise FileNotFoundError'));
});

test('validateVideoRelease enforces title, tag limits, and video file extension', () => {
  const validResult = validateVideoRelease({
    title: 'Valid Release Title',
    description: 'Clean summary.',
    tags: ['python', 'youtube'],
    filePath: 'videos/episode1.mp4',
    privacyStatus: 'unlisted',
  });
  assert.equal(validResult.valid, true);
  assert.equal(validResult.errors.length, 0);

  const invalidResult = validateVideoRelease({
    title: '',
    description: 'ok',
    tags: Array.from({ length: 60 }, (_, i) => `long-tag-item-${i}`),
    filePath: 'videos/readme.txt',
    privacyStatus: 'public',
  });
  assert.equal(invalidResult.valid, false);
  assert.equal(invalidResult.errors.length, 3);
});

test('calculateQuotaUsage accounts for published and queued releases', () => {
  const quota = calculateQuotaUsage(INITIAL_VIDEO_RELEASES, true);
  // 2 published (3300) + 1 queued (1650) = 4950 used/reserved out of 10000
  assert.equal(quota.unitsPerUpload, 1650);
  assert.equal(quota.usedUnits, 3300);
  assert.equal(quota.reservedUnits, 1650);
  assert.equal(quota.remainingUnits, 5050);
  assert.equal(quota.maxUploadsRemaining, 3);
});

test('buildSimulationSteps fails auth step in legacy API key mode and succeeds in OAuth2 mode', () => {
  const legacySteps = buildSimulationSteps(
    { ...DEFAULT_PIPELINE_CONFIG, authMode: 'api_key_legacy', dryRunFlag: false },
    INITIAL_VIDEO_RELEASES[0]
  );
  assert.ok(legacySteps[3].output.includes('HttpError 401'));
  assert.equal(legacySteps[4].status, 'skipped');

  const oauthSteps = buildSimulationSteps(DEFAULT_PIPELINE_CONFIG, INITIAL_VIDEO_RELEASES[0]);
  assert.ok(oauthSteps[3].output.includes('Exchanged YOUTUBE_REFRESH_TOKEN'));
  assert.equal(oauthSteps[4].status, 'pending');
});
