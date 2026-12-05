import { describe, expect, it } from 'vitest';
import {
  LIMITS,
  clip,
  checkApiUsage,
  findApiHosts,
  parseGithubUrl,
  priority,
  readGithubRepo,
  selectFiles
} from '../../src/modules/repo/github-repo.reader';

describe('parseGithubUrl', () => {
  it('accepts normal repository URLs in the common shapes', () => {
    expect(parseGithubUrl('https://github.com/aisha/weather-app')).toEqual({ owner: 'aisha', repo: 'weather-app' });
    expect(parseGithubUrl('https://github.com/aisha/weather-app.git')).toEqual({ owner: 'aisha', repo: 'weather-app' });
    expect(parseGithubUrl('https://www.github.com/aisha/weather-app/tree/main/src')).toEqual({
      owner: 'aisha',
      repo: 'weather-app'
    });
    expect(parseGithubUrl(' https://github.com/a/b/ ')).toEqual({ owner: 'a', repo: 'b' });
  });

  it('rejects anything that is not a github.com repo (SSRF guard)', () => {
    for (const bad of [
      'https://evil.com/aisha/weather-app',
      'https://github.com.evil.com/aisha/weather-app',
      'http://169.254.169.254/latest/meta-data',
      'https://github.com/aisha',
      'https://gitlab.com/aisha/weather-app',
      'file:///etc/passwd',
      'https://github.com/../x',
      ''
    ]) {
      expect(parseGithubUrl(bad), bad).toBeNull();
    }
  });
});

describe('file selection', () => {
  it('prioritises README, manifests, source and tests; skips noise', () => {
    expect(priority('README.md', 500)).toBe(100);
    expect(priority('package.json', 500)).toBe(90);
    expect(priority('src/api/client.ts', 500)!).toBeGreaterThan(priority('scripts/x.ts', 500)!);
    expect(priority('tests/client.test.ts', 500)).not.toBeNull();
    expect(priority('node_modules/x/index.js', 500)).toBeNull();
    expect(priority('pnpm-lock.yaml', 500)).toBeNull();
    expect(priority('logo.png', 500)).toBeNull();
    expect(priority('dist/bundle.js', 500)).toBeNull();
    expect(priority('src/huge.ts', LIMITS.maxFileBytes + 1)).toBeNull();
    expect(priority('src/empty.ts', 0)).toBeNull();
  });

  it('caps the number of files and keeps the best ones', () => {
    const tree = Array.from({ length: 100 }, (_, i) => ({ path: `src/f${i}.ts`, size: 100 + i }));
    tree.push({ path: 'README.md', size: 200 });
    const chosen = selectFiles(tree);
    expect(chosen.length).toBe(LIMITS.maxFiles);
    expect(chosen[0]!.path).toBe('README.md');
  });
});

describe('clip', () => {
  it('returns short files untouched', () => {
    expect(clip('hello', 100)).toBe('hello');
  });

  it('keeps both the start and the end of an oversized file, and says what was omitted', () => {
    const raw = 'START' + 'x'.repeat(5000) + 'END';
    const out = clip(raw, 1000);
    expect(out.startsWith('START')).toBe(true);
    expect(out.endsWith('END')).toBe(true);
    expect(out).toMatch(/characters omitted/);
    expect(out.length).toBeLessThan(1100);
  });
});

describe('API checks', () => {
  it('extracts API hosts from a brief and ignores github links', () => {
    const brief = '**API:** [Open-Meteo](https://open-meteo.com/) and https://api.frankfurter.dev/v1 — see https://github.com/x/y';
    expect(findApiHosts(brief)).toEqual(['open-meteo.com', 'api.frankfurter.dev']);
  });

  it('reports whether the code references each API host', () => {
    const files = [
      { path: 'src/weather.ts', content: "fetch('https://api.open-meteo.com/v1/forecast')", truncated: false },
      { path: 'README.md', content: 'A weather app', truncated: false }
    ];
    expect(checkApiUsage(files, ['open-meteo.com', 'frankfurter.dev'])).toEqual([
      { host: 'open-meteo.com', found: true, files: ['src/weather.ts'] },
      { host: 'frankfurter.dev', found: false, files: [] }
    ]);
  });
});

describe('readGithubRepo', () => {
  const tree = [
    { path: 'README.md', type: 'blob', size: 40 },
    { path: 'package.json', type: 'blob', size: 30 },
    { path: 'src/weather.ts', type: 'blob', size: 60 },
    { path: 'src/weather.test.ts', type: 'blob', size: 50 },
    { path: 'node_modules/left-pad/index.js', type: 'blob', size: 20 },
    { path: 'logo.png', type: 'blob', size: 900 },
    { path: 'src', type: 'tree' }
  ];
  const contents: Record<string, string> = {
    'README.md': '# Weather\nRun it.',
    'package.json': '{"name":"weather"}',
    'src/weather.ts': "export const url = 'https://api.open-meteo.com/v1/forecast'",
    'src/weather.test.ts': "it('works', () => {})"
  };

  const fakeFetch = async (url: string) => {
    if (url.endsWith('/repos/a/b')) return json({ default_branch: 'main' });
    if (url.includes('/git/trees/main')) return json({ tree });
    const m = /raw\.githubusercontent\.com\/a\/b\/main\/(.+)$/.exec(url);
    if (m && contents[decodeURIComponent(m[1]!)]) return text(contents[decodeURIComponent(m[1]!)]!);
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  };
  const json = (v: unknown) => ({ ok: true, status: 200, json: async () => v, text: async () => JSON.stringify(v) });
  const text = (s: string) => ({ ok: true, status: 200, json: async () => ({}), text: async () => s });

  it('reads the selected files and never touches ignored ones', async () => {
    const snap = await readGithubRepo('https://github.com/a/b', { fetchImpl: fakeFetch });
    expect(snap.branch).toBe('main');
    expect(snap.files.map((f) => f.path)).toEqual([
      'README.md',
      'package.json',
      'src/weather.ts',
      'src/weather.test.ts'
    ]);
    expect(snap.tree).not.toContain('node_modules/left-pad/index.js');
  });

  it('turns GitHub errors into readable messages', async () => {
    const notFound = async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' });
    await expect(readGithubRepo('https://github.com/a/b', { fetchImpl: notFound })).rejects.toThrow(/not found/i);
    const limited = async () => ({ ok: false, status: 403, json: async () => ({}), text: async () => '' });
    await expect(readGithubRepo('https://github.com/a/b', { fetchImpl: limited })).rejects.toThrow(/rate limit/i);
    await expect(readGithubRepo('https://evil.com/a/b', { fetchImpl: fakeFetch })).rejects.toThrow(/github\.com/);
  });

  it('refuses private repositories', async () => {
    const priv = async () => json({ default_branch: 'main', private: true });
    await expect(readGithubRepo('https://github.com/a/b', { fetchImpl: priv })).rejects.toThrow(/private/i);
  });
});
