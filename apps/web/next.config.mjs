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

/** @type {import('next').NextConfig} */
const nextConfig = {};

export default nextConfig;
