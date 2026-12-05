import { useState } from 'react';
import { Check, Copy, KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';
import type { PipelineConfig } from '../types/pipeline';

interface SecretsGuideViewProps {
  config: PipelineConfig;
  onSwitchToOAuth: () => void;
}

const REFRESH_TOKEN_BOOTSTRAP_SCRIPT = `import json
from google_auth_oauthlib.flow import InstalledAppFlow

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]

# Run once locally with your downloaded Google Cloud OAuth Desktop client_secrets.json
flow = InstalledAppFlow.from_client_secrets_file("client_secrets.json", SCOPES)
creds = flow.run_local_server(port=0)

print("Store these values in GitHub Repository Settings -> Secrets -> Actions:")
print("YOUTUBE_CLIENT_ID     =", creds.client_id)
print("YOUTUBE_CLIENT_SECRET =", creds.client_secret)
print("YOUTUBE_REFRESH_TOKEN =", creds.refresh_token)
`;

export function SecretsGuideView({ config, onSwitchToOAuth }: SecretsGuideViewProps) {
  const [copiedScript, setCopiedScript] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(REFRESH_TOKEN_BOOTSTRAP_SCRIPT);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      setCopiedScript(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
              GitHub Actions Secrets &amp; OAuth 2.0 Reference
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Never commit credentials or AI keys into repository files or chat prompts. Store all tokens strictly inside GitHub Encrypted Secrets.
            </p>
          </div>
          {config.authMode === 'api_key_legacy' && (
            <button
              type="button"
              onClick={onSwitchToOAuth}
              className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch Workflow to OAuth 2.0
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-red-200 bg-red-50/40 rounded-md p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
              <ShieldOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              Why YOUTUBE_API_KEY Fails for Uploads
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              A Google API Key (<span className="font-mono">developerKey</span>) only identifies a Cloud project for public read-only endpoints such as <span className="font-mono">videos.list</span>. Calling <span className="font-mono">videos.insert</span> returns <span className="font-mono font-semibold">401 Login Required</span> because YouTube must know which channel owns the upload.
            </p>
          </div>

          <div className="border border-emerald-200 bg-emerald-50/40 rounded-md p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              Headless CI OAuth 2.0 Refresh Flow
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Ubuntu CI runners cannot open a browser consent prompt. Authorize your YouTube channel once locally to mint a long-lived <span className="font-mono">YOUTUBE_REFRESH_TOKEN</span>, then exchange it silently in <span className="font-mono">upload_script.py</span> on every push.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3">GitHub Secret Name</th>
                <th className="py-2.5 px-3">Requirement</th>
                <th className="py-2.5 px-3">Purpose in CI Runner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              <tr>
                <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">YOUTUBE_CLIENT_ID</td>
                <td className="py-2.5 px-3 text-emerald-700 font-medium">Required (OAuth2)</td>
                <td className="py-2.5 px-3 text-slate-600">OAuth 2.0 Desktop Client ID from Google Cloud Console.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">YOUTUBE_CLIENT_SECRET</td>
                <td className="py-2.5 px-3 text-emerald-700 font-medium">Required (OAuth2)</td>
                <td className="py-2.5 px-3 text-slate-600">Matching client secret paired with the refresh token.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">YOUTUBE_REFRESH_TOKEN</td>
                <td className="py-2.5 px-3 text-emerald-700 font-medium">Required (OAuth2)</td>
                <td className="py-2.5 px-3 text-slate-600">Offline token scoped to <span className="font-mono">youtube.upload</span>.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">AI_METADATA_API_KEY</td>
                <td className="py-2.5 px-3 text-slate-600 font-medium">Optional</td>
                <td className="py-2.5 px-3 text-slate-600">Injected only if your runner auto-generates descriptions before upload. Rotate exposed keys immediately.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <KeyRound className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              One-Time Local OAuth Refresh Token Generator (get_refresh_token.py)
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer"
            >
              {copiedScript ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy Helper Script
                </>
              )}
            </button>
          </div>
          <pre className="rounded-lg bg-slate-950 text-slate-100 p-4 font-mono text-xs leading-6 overflow-x-auto">
            {REFRESH_TOKEN_BOOTSTRAP_SCRIPT}
          </pre>
        </div>
      </section>
    </div>
  );
}
