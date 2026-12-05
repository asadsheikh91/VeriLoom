/**
 * Reads a candidate's public GitHub repository so Stage 1 scores the *code*, not just the write-up.
 *
 * Safety model:
 *  - Only github.com repository URLs are accepted; every request goes to api.github.com or
 *    raw.githubusercontent.com (no arbitrary host => no SSRF).
 *  - Read-only: nothing from the repo is ever executed or installed.
 *  - Hard caps on file count, bytes per file and total bytes, plus per-request timeouts.
 *  - Content is untrusted. The scorer's prompt tells the model to treat it as data (prompt-injection guard).
 */

export type RepoFile = { path: string; content: string; truncated: boolean };

export type ApiCheck = { host: string; found: boolean; files: string[] };

export type RepoSnapshot = {
  url: string;
  owner: string;
  repo: string;
  branch: string;
  /** Up to TREE_LIST_MAX paths, so the model sees the project shape even for files it could not read. */
  tree: string[];
  treeCount: number;
  files: RepoFile[];
  notes: string[];
};

/** What we persist and show to the company: which files were read and what the automated checks found. */
export type RepoEvidence = {
  url: string;
  branch: string | null;
  treeCount: number;
  filesRead: { path: string; bytes: number; truncated: boolean }[];
  apiChecks: ApiCheck[];
  notes: string[];
  error: string | null;
};

export const LIMITS = {
  maxFiles: 24,
  maxTotalChars: 100_000,
  perFileChars: 30_000,
  readmeChars: 6_000,
  maxFileBytes: 120_000,
  treeListMax: 250,
  concurrency: 6,
  timeoutMs: 8_000
} as const;

type FetchLike = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export type ReaderOptions = {
  token?: string;
  fetchImpl?: FetchLike;
};

// ─── URL parsing ────────────────────────────────────────────────

const GITHUB_URL = /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:[/#?].*)?$/;

export function parseGithubUrl(url: string): { owner: string; repo: string } | null {
  const m = GITHUB_URL.exec(url.trim());
  if (!m) return null;
  const [, owner, repo] = m;
  if (!owner || !repo || owner === '.' || owner === '..' || repo === '.' || repo === '..') return null;
  return { owner, repo };
}

// ─── File selection ─────────────────────────────────────────────

const SKIP_DIR =
  /(^|\/)(node_modules|dist|build|out|\.next|\.nuxt|coverage|vendor|venv|\.venv|__pycache__|\.git|target|\.idea|\.vscode)(\/|$)/;
const SKIP_FILE =
  /(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|poetry\.lock|Cargo\.lock|go\.sum|composer\.lock|\.min\.(js|css)|\.map|\.svg|\.png|\.jpe?g|\.gif|\.ico|\.webp|\.woff2?|\.ttf|\.otf|\.pdf|\.zip|\.gz|\.lock|\.snap)$/i;
const CODE_EXT = /\.(tsx?|jsx?|mjs|cjs|py|go|rs|java|kt|cs|rb|php|swift|vue|svelte|dart|scala|c|cc|cpp|h|hpp|sh)$/i;
const MANIFEST =
  /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|go\.mod|Cargo\.toml|pom\.xml|build\.gradle|Gemfile|composer\.json)$/i;
const README = /^readme(\.md|\.rst|\.txt)?$/i;
const SRC_DIR = /^(src|app|lib|server|api|cmd|pkg|components|pages|routes|internal)\//i;
const TEST_PATH = /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.[a-z]+$/i;

/** Higher = read first. null = never read. */
export function priority(path: string, size: number): number | null {
  if (size === 0 || size > LIMITS.maxFileBytes) return null;
  if (SKIP_DIR.test(path) || SKIP_FILE.test(path)) return null;

  const depth = path.split('/').length - 1;
  const name = path.split('/').pop() ?? path;

  if (depth === 0 && README.test(name)) return 100;
  if (MANIFEST.test(path) && depth <= 1) return 90;
  if (CODE_EXT.test(path)) {
    if (TEST_PATH.test(path)) return 70 - depth;
    if (SRC_DIR.test(path)) return 78 - depth * 2;
    return 56 - depth * 2;
  }
  if (/^\.github\/workflows\/.+\.ya?ml$/i.test(path)) return 30;
  if (/(^|\/)(Dockerfile|docker-compose\.ya?ml)$/i.test(path)) return 25;
  if (/(^|\/)index\.html$/i.test(path) && depth <= 1) return 35;
  return null;
}

export function selectFiles<T extends { path: string; size: number }>(tree: T[]): T[] {
  return tree
    .map((f) => ({ f, p: priority(f.path, f.size) }))
    .filter((x): x is { f: T; p: number } => x.p !== null)
    .sort((a, b) => b.p - a.p || a.f.size - b.f.size)
    .slice(0, LIMITS.maxFiles)
    .map((x) => x.f);
}

/**
 * Keep the start AND the end of an oversized file. Entry points and the logic that wires things together
 * often sit at the bottom, so a plain head-only cut would hide exactly what the scorer needs.
 */
export function clip(raw: string, cap: number): string {
  if (raw.length <= cap) return raw;
  const head = Math.floor(cap * 0.7);
  const tail = cap - head;
  const omitted = raw.length - head - tail;
  return `${raw.slice(0, head)}\n/* … ${omitted} characters omitted by the evaluator … */\n${raw.slice(raw.length - tail)}`;
}

// ─── HTTP ───────────────────────────────────────────────────────

const defaultFetch: FetchLike = (url, init) => fetch(url, init) as ReturnType<FetchLike>;

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fn(ctrl.signal);
  } finally {
    clearTimeout(t);
  }
}

function ghHeaders(token?: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'veriloom-evaluator',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

async function ghJson<T>(url: string, opts: ReaderOptions): Promise<T> {
  const f = opts.fetchImpl ?? defaultFetch;
  const res = await withTimeout((signal) => f(url, { headers: ghHeaders(opts.token), signal }), LIMITS.timeoutMs);
  if (res.status === 404) throw new Error('Repository not found, or it is private');
  if (res.status === 403 || res.status === 429) throw new Error('GitHub rate limit reached, try again shortly');
  if (!res.ok) throw new Error(`GitHub responded with HTTP ${res.status}`);
  return (await res.json()) as T;
}

// ─── Main entry ─────────────────────────────────────────────────

type RepoMeta = { default_branch: string; private?: boolean; archived?: boolean; size?: number };
type TreeResp = { tree: Array<{ path: string; type: string; size?: number }>; truncated?: boolean };

export async function readGithubRepo(url: string, opts: ReaderOptions = {}): Promise<RepoSnapshot> {
  const parsed = parseGithubUrl(url);
  if (!parsed) throw new Error('Repository link is not a github.com repository URL');
  const { owner, repo } = parsed;
  const f = opts.fetchImpl ?? defaultFetch;
  const notes: string[] = [];

  const meta = await ghJson<RepoMeta>(`https://api.github.com/repos/${owner}/${repo}`, opts);
  if (meta.private) throw new Error('Repository is private');
  const branch = meta.default_branch;

  const treeResp = await ghJson<TreeResp>(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    opts
  );
  if (treeResp.truncated) notes.push('Repository is very large: GitHub truncated the file listing.');

  const blobs = treeResp.tree
    .filter((t) => t.type === 'blob')
    .map((t) => ({ path: t.path, size: t.size ?? 0 }));

  const chosen = selectFiles(blobs);
  if (chosen.length === 0) notes.push('No readable source files were found in the repository.');

  const files: RepoFile[] = [];
  let total = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < chosen.length) {
      const file = chosen[cursor++]!;
      if (total >= LIMITS.maxTotalChars) return;
      try {
        const raw = await withTimeout(
          async (signal) => {
            const res = await f(
              `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${file.path
                .split('/')
                .map(encodeURIComponent)
                .join('/')}`,
              { headers: { 'User-Agent': 'veriloom-evaluator' }, signal }
            );
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.text();
          },
          LIMITS.timeoutMs
        );
        const cap = README.test(file.path) ? LIMITS.readmeChars : LIMITS.perFileChars;
        const content = clip(raw, cap);
        if (total + content.length > LIMITS.maxTotalChars) return;
        total += content.length;
        files.push({ path: file.path, content, truncated: raw.length > cap });
      } catch {
        notes.push(`Could not read ${file.path}`);
      }
    }
  };
  await Promise.all(Array.from({ length: LIMITS.concurrency }, worker));

  // Stable order: highest-priority first, as selected.
  const order = new Map(chosen.map((c, i) => [c.path, i]));
  files.sort((a, b) => (order.get(a.path) ?? 0) - (order.get(b.path) ?? 0));

  const tree = blobs.map((b) => b.path).filter((p) => !SKIP_DIR.test(p));
  return {
    url,
    owner,
    repo,
    branch,
    tree: tree.slice(0, LIMITS.treeListMax),
    treeCount: tree.length,
    files,
    notes
  };
}

// ─── Deterministic checks ───────────────────────────────────────

const IGNORED_HOSTS = new Set(['github.com', 'raw.githubusercontent.com', 'example.com', 'localhost']);

/** Hostnames of the APIs named in a challenge brief (markdown links and bare URLs). */
export function findApiHosts(instructions: string): string[] {
  const hosts = new Set<string>();
  for (const m of instructions.matchAll(/https?:\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,})/gi)) {
    const host = m[1]!.toLowerCase().replace(/^www\./, '');
    if (!IGNORED_HOSTS.has(host)) hosts.add(host);
  }
  return [...hosts];
}

/** `api.open-meteo.com` → `open-meteo.com` (good enough for the hosts in the public-apis list). */
const registrable = (host: string) => host.split('.').slice(-2).join('.');

export function checkApiUsage(files: RepoFile[], hosts: string[]): ApiCheck[] {
  return hosts.map((host) => {
    const needle = registrable(host);
    const hit = files.filter((f) => f.content.toLowerCase().includes(needle)).map((f) => f.path);
    return { host, found: hit.length > 0, files: hit.slice(0, 5) };
  });
}

export function toEvidence(
  url: string,
  snapshot: RepoSnapshot | null,
  apiChecks: ApiCheck[],
  error: string | null
): RepoEvidence {
  return {
    url,
    branch: snapshot?.branch ?? null,
    treeCount: snapshot?.treeCount ?? 0,
    filesRead: (snapshot?.files ?? []).map((f) => ({
      path: f.path,
      bytes: f.content.length,
      truncated: f.truncated
    })),
    apiChecks,
    notes: snapshot?.notes ?? [],
    error
  };
}
