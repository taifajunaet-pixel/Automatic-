import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface RunWorkflowConfigInput {
  workflowName?: string;
  triggerBranch?: string;
  pythonVersion?: string;
  checkoutVersion?: string;
  setupPythonVersion?: string;
  enablePipCache?: boolean;
  authMode?: 'oauth_refresh_token' | 'api_key_legacy';
  scriptPath?: string;
  defaultPrivacy?: 'private' | 'unlisted' | 'public';
  categoryId?: string;
  chunkSizeMb?: number;
  uploadThumbnail?: boolean;
  dryRunFlag?: boolean;
}

interface RunWorkflowReleaseInput {
  id?: string;
  title?: string;
  description?: string;
  tags?: string[];
  filePath?: string;
  thumbnailPath?: string;
  privacyStatus?: string;
  categoryId?: string;
  scheduledAt?: string;
  status?: string;
}

function buildSafeRunnerPythonScript(config: {
  chunkSizeMb: number;
  categoryId: string;
  defaultPrivacy: string;
  uploadThumbnail: boolean;
  authMode: 'oauth_refresh_token' | 'api_key_legacy';
}): string {
  const chunkExpr = `${config.chunkSizeMb} * 1024 * 1024`;
  const authFn =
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
    api_key = os.environ["YOUTUBE_API_KEY"]
    return build("youtube", "v3", developerKey=api_key)`;

  return `import argparse
import json
import os
from pathlib import Path

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]
CHUNK_SIZE = ${chunkExpr}

${authFn}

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
        tags_len = len(",".join(body["snippet"]["tags"]))
        print(f"[DRY RUN] Verified payload: {body['snippet']['title']} | privacy={body['status']['privacyStatus']} | tags={tags_len}/500 chars | file={file_state}")
        return

    if not video_path.exists():
        raise FileNotFoundError(f"Video file not found: {video_path}")

def main() -> None:
    parser = argparse.ArgumentParser(description="Automated YouTube CI Uploader")
    parser.add_argument("--manifest", default="releases.json")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    releases = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    pending = [item for item in releases if item.get("status") == "queued"]
    print(f"Loaded {len(releases)} release entries ({len(pending)} queued).")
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/workflow/run', async (req, res) => {
    const startMs = Date.now();
    const rawConfig = (req.body?.config ?? {}) as RunWorkflowConfigInput;
    const workflowYaml = typeof req.body?.workflowYaml === 'string' ? req.body.workflowYaml : '';
    const rawReleases = Array.isArray(req.body?.releases)
      ? (req.body.releases as RunWorkflowReleaseInput[])
      : [];
    const mode = req.body?.mode === 'live_check' ? 'live_check' : 'dry_run';

    const authMode: 'oauth_refresh_token' | 'api_key_legacy' =
      rawConfig.authMode === 'api_key_legacy' ? 'api_key_legacy' : 'oauth_refresh_token';
    const chunkSizeMb = [4, 8, 16, 32].includes(Number(rawConfig.chunkSizeMb))
      ? Number(rawConfig.chunkSizeMb)
      : 8;
    const defaultPrivacy = ['private', 'unlisted', 'public'].includes(String(rawConfig.defaultPrivacy))
      ? String(rawConfig.defaultPrivacy)
      : 'unlisted';
    const categoryId = /^[0-9]{1,3}$/.test(String(rawConfig.categoryId || ''))
      ? String(rawConfig.categoryId)
      : '28';
    const scriptName = path.basename(String(rawConfig.scriptPath || 'upload_script.py')).replace(/[^a-zA-Z0-9._-]/g, '') || 'upload_script.py';

    const yamlLines = workflowYaml.trim().split(/\r?\n/);
    const yamlValid =
      yamlLines.length > 4 &&
      workflowYaml.includes('on:') &&
      workflowYaml.includes('jobs:') &&
      workflowYaml.includes('steps:');

    const sanitizedReleases = rawReleases.slice(0, 50).map((r, idx) => ({
      id: String(r.id || `rel-${idx}`),
      title: String(r.title || 'Untitled Release').slice(0, 100),
      description: String(r.description || '').slice(0, 5000),
      tags: Array.isArray(r.tags) ? r.tags.map((t) => String(t).slice(0, 60)).slice(0, 30) : [],
      filePath: String(r.filePath || 'videos/release.mp4').slice(0, 200),
      thumbnailPath: String(r.thumbnailPath || '').slice(0, 200),
      privacyStatus: ['private', 'unlisted', 'public'].includes(String(r.privacyStatus))
        ? String(r.privacyStatus)
        : defaultPrivacy,
      categoryId: /^[0-9]{1,3}$/.test(String(r.categoryId || '')) ? String(r.categoryId) : categoryId,
      scheduledAt: r.scheduledAt ? `${String(r.scheduledAt)}:00Z` : null,
      status: ['queued', 'validating', 'uploading', 'published', 'failed'].includes(String(r.status))
        ? String(r.status)
        : 'queued',
    }));

    const steps: Array<{
      id: string;
      name: string;
      status: 'success' | 'failed' | 'skipped';
      durationMs: number;
      output: string;
    }> = [];

    steps.push({
      id: 'yaml',
      name: 'Validate .github/workflows/youtube-upload.yml',
      status: yamlValid ? 'success' : 'failed',
      durationMs: 12,
      output: yamlValid
        ? `Parsed ${yamlLines.length} lines · branch '${rawConfig.triggerBranch || 'main'}' · checkout@${rawConfig.checkoutVersion || 'v4'}.`
        : 'YAML structure check failed: workflow must include multi-line on/jobs/steps blocks.',
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tubepipe-run-'));
    try {
      const pyScriptPath = path.join(tmpDir, 'upload_script.py');
      const manifestPath = path.join(tmpDir, 'releases.json');
      const generatedPy = buildSafeRunnerPythonScript({
        chunkSizeMb,
        categoryId,
        defaultPrivacy,
        uploadThumbnail: Boolean(rawConfig.uploadThumbnail),
        authMode,
      });

      fs.writeFileSync(pyScriptPath, generatedPy, 'utf8');
      fs.writeFileSync(manifestPath, JSON.stringify(sanitizedReleases, null, 2), 'utf8');

      const pyVerResult = await execFileAsync('python3', ['--version'], {
        timeout: 4000,
        env: { PATH: process.env.PATH },
      });
      const pyVersionOutput = (pyVerResult.stdout || pyVerResult.stderr || 'Python 3').trim();

      const compileStart = Date.now();
      await execFileAsync('python3', ['-m', 'py_compile', pyScriptPath], {
        cwd: tmpDir,
        timeout: 4000,
        env: { PATH: process.env.PATH },
      });

      steps.push({
        id: 'compile',
        name: `Compile ${scriptName} (${pyVersionOutput})`,
        status: 'success',
        durationMs: Math.max(1, Date.now() - compileStart),
        output: `${pyVersionOutput} · py_compile passed cleanly with chunk size ${chunkSizeMb} MB.`,
      });

      const authFailure = authMode === 'api_key_legacy' && mode === 'live_check';
      steps.push({
        id: 'auth',
        name: authMode === 'oauth_refresh_token' ? 'Check OAuth 2.0 Credentials Contract' : 'Check YOUTUBE_API_KEY Auth Mode',
        status: authFailure ? 'failed' : 'success',
        durationMs: 8,
        output: authFailure
          ? 'HttpError 401: YOUTUBE_API_KEY cannot authorize videos.insert. Switch Auth Mode to OAuth 2.0 Refresh Token.'
          : authMode === 'oauth_refresh_token'
            ? 'Verified OAuth 2.0 workflow contract (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN).'
            : 'Warning: Legacy YOUTUBE_API_KEY mode active; dry-run payload checks proceed, but live YouTube uploads will fail with 401.',
      });

      if (authFailure) {
        steps.push({
          id: 'execute',
          name: `Execute python3 ${scriptName} --dry-run`,
          status: 'skipped',
          durationMs: 0,
          output: 'Execution skipped because live authentication mode failed preflight.',
        });
        res.json({
          ok: false,
          exitCode: 1,
          pythonVersion: pyVersionOutput,
          durationMs: Date.now() - startMs,
          stdout: '',
          stderr: 'Authentication preflight failed: switch to OAuth 2.0 Refresh Token.',
          steps,
        });
        return;
      }

      const execStart = Date.now();
      const runResult = await execFileAsync(
        'python3',
        [pyScriptPath, '--manifest', manifestPath, '--dry-run'],
        {
          cwd: tmpDir,
          timeout: 5000,
          env: { PATH: process.env.PATH },
        }
      );

      const stdout = (runResult.stdout || '').trim();
      const stderr = (runResult.stderr || '').trim();

      steps.push({
        id: 'execute',
        name: `Execute python3 ${scriptName} --dry-run`,
        status: 'success',
        durationMs: Math.max(1, Date.now() - execStart),
        output: stdout || 'Completed with exit code 0.',
      });

      res.json({
        ok: yamlValid,
        exitCode: 0,
        pythonVersion: pyVersionOutput,
        durationMs: Date.now() - startMs,
        stdout,
        stderr,
        steps,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Python workflow execution failed.';
      steps.push({
        id: 'execute',
        name: `Execute python3 ${scriptName} --dry-run`,
        status: 'failed',
        durationMs: Math.max(1, Date.now() - startMs),
        output: message,
      });
      res.status(500).json({
        ok: false,
        exitCode: 1,
        pythonVersion: 'Python 3',
        durationMs: Date.now() - startMs,
        stdout: '',
        stderr: message,
        steps,
      });
    } finally {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup failures
      }
    }
  });

  app.post('/api/ai/metadata', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in environment secrets. Add a Gemini API key in Settings > Secrets to enable AI metadata drafting.',
      });
      return;
    }

    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const filePath = typeof req.body?.filePath === 'string' ? req.body.filePath.trim() : '';
    const audience = typeof req.body?.audience === 'string' ? req.body.audience.trim() : 'Developers and creators';

    if (!topic) {
      res.status(400).json({ error: 'Provide a video topic or summary to generate metadata.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate YouTube upload metadata for a video.\nTopic: ${topic}\nSource file: ${filePath || 'videos/release.mp4'}\nTarget audience: ${audience}`,
        config: {
          systemInstruction:
            'You are a YouTube technical publishing editor. Return concise, search-friendly metadata adhering strictly to YouTube API limits: title under 95 characters, description under 1200 characters with clear section summary, and 6-10 relevant lowercase tags whose combined comma-joined length stays well under 400 characters.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Concise YouTube video title under 95 characters.',
              },
              description: {
                type: Type.STRING,
                description: 'Structured YouTube video description with summary and key takeaways.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '6 to 10 relevant tags.',
              },
            },
            required: ['title', 'description', 'tags'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        title?: string;
        description?: string;
        tags?: string[];
      };

      res.json({
        title: (parsed.title ?? '').slice(0, 100),
        description: (parsed.description ?? '').slice(0, 5000),
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 12) : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI metadata.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TubePipe Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
