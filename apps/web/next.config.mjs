import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextDir = path.dirname(require.resolve('next/package.json'));
const { loadEnvConfig } = require(require.resolve('@next/env', { paths: [nextDir] }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dev = process.env.NODE_ENV !== 'production';

// Monorepo: Next only auto-loads `apps/web/.env*` by default. Also load repo-root `.env*`
// so `NEXT_PUBLIC_CLERK_*` / `CLERK_*` in the workspace root apply when you run `next dev` here.
const repoRoot = path.resolve(__dirname, '..', '..');
loadEnvConfig(repoRoot, dev);
loadEnvConfig(__dirname, dev);

// `loadEnvConfig` caches its first result, and Next has already loaded apps/web's env by the time
// this file runs, so the calls above return without ever reading the repo-root `.env`.
// Copy the web-relevant keys across explicitly (apps/web/.env* still wins when a key is already set).
const rootEnvFile = path.join(repoRoot, '.env');
if (fs.existsSync(rootEnvFile)) {
  for (const line of fs.readFileSync(rootEnvFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(NEXT_PUBLIC_[A-Z0-9_]+|API_PROXY_TARGET)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}

const stripTrailingSlash = (value) => value.replace(/\/$/, '');

/**
 * In development, proxy /api/* to the Express API so the browser can call same-origin `/api/...`
 * (works when Next uses a non-default port and avoids talking to the wrong host).
 * In production, set API_PROXY_TARGET if the app should proxy; otherwise use NEXT_PUBLIC_API_BASE_URL on the client.
 */
const apiProxyTarget = () => {
  const fromEnv = process.env.API_PROXY_TARGET?.trim();
  if (fromEnv) return stripTrailingSlash(fromEnv);
  return 'http://127.0.0.1:4000';
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Root-level .env values are loaded above but Next does not inline them into the client/edge
  // bundles on its own, so pin the demo flag explicitly (read by layout, AuthProvider, middleware).
  env: {
    NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE === 'true' ? 'true' : 'false'
  },
  async redirects() {
    return [
      { source: '/company/dashboard', destination: '/dashboard/company', permanent: false },
      { source: '/company/dashboard/:path*', destination: '/dashboard/company/:path*', permanent: false }
    ];
  },
  async rewrites() {
    // Local speech service (Whisper STT + Piper TTS). Same-origin proxy => no CORS, and the service stays bound to 127.0.0.1.
    const speech = {
      source: '/speech/:path*',
      destination: `${stripTrailingSlash(process.env.SPEECH_PROXY_TARGET?.trim() || 'http://127.0.0.1:8765')}/:path*`
    };
    if (process.env.NODE_ENV === 'production') {
      const t = process.env.API_PROXY_TARGET?.trim();
      return [...(t ? [{ source: '/api/:path*', destination: `${stripTrailingSlash(t)}/api/:path*` }] : []), speech];
    }
    return [
      {
        source: '/api/:path*',
        destination: `${apiProxyTarget()}/api/:path*`
      },
      speech
    ];
  }
};

export default nextConfig;
