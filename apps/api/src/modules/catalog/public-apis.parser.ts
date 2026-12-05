/**
 * Parser for the public-apis/public-apis README (https://github.com/public-apis/public-apis, MIT).
 * Each `### Category` heading is followed by a table: API | Description | Auth | HTTPS | CORS.
 */

export type PublicApiEntry = {
  name: string;
  url: string;
  description: string;
  /** 'none' when the API needs no credentials; otherwise the raw scheme (apiKey, OAuth, ...). */
  auth: string;
  https: boolean;
  cors: 'yes' | 'no' | 'unknown';
  category: string;
};

export const PUBLIC_APIS_README_URL =
  'https://raw.githubusercontent.com/public-apis/public-apis/master/README.md';

const LINK = /^\[(.+?)\]\((https?:\/\/[^)\s]+)\)/;

/** README headings that list APIs but are sponsor blocks, not real categories. */
const NOT_A_CATEGORY = /apilayer suite/i;

export const slugifyCategory = (category: string): string =>
  category
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function parsePublicApisReadme(markdown: string): PublicApiEntry[] {
  const entries: PublicApiEntry[] = [];
  let category: string | null = null;

  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^###\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const title = heading[1] ?? null;
      category = title && !NOT_A_CATEGORY.test(title) ? title : null;
      continue;
    }
    if (!category || !line.startsWith('| [')) continue;

    // "| a | b | c | d | e |"  ->  ['a','b','c','d','e']
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells.length < 5) continue;

    const link = LINK.exec(cells[0] ?? '');
    if (!link) continue;

    const auth = (cells[2] ?? '').replace(/`/g, '').trim();
    const cors = (cells[4] ?? '').toLowerCase();

    entries.push({
      name: link[1]!.trim(),
      url: link[2]!,
      description: cells[1] ?? '',
      auth: auth.toLowerCase() === 'no' ? 'none' : auth,
      https: /^yes$/i.test(cells[3] ?? ''),
      cors: cors === 'yes' ? 'yes' : cors === 'no' ? 'no' : 'unknown',
      category
    });
  }
  return entries;
}

/** APIs a candidate can call immediately: no credentials, served over HTTPS. */
export const isKeylessHttps = (e: PublicApiEntry): boolean => e.auth === 'none' && e.https;

export async function fetchPublicApisReadme(url = PUBLIC_APIS_README_URL): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch public-apis README: HTTP ${res.status}`);
  return res.text();
}
