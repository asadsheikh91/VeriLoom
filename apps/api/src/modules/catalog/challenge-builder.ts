import type { PublicApiEntry } from './public-apis.parser';

export type ChallengeQuestion = {
  questionText: string;
  maxMarks: number;
  scoringCriteria: string;
};

export type Challenge = {
  title: string;
  description: string;
  instructions: string;
  questions: ChallengeQuestion[];
};

/** Hand-written briefs for APIs that make good demos. Anything else falls back to a generic brief. */
type Brief = { match: (e: PublicApiEntry) => boolean; title: string; goal: string; edgeCases: string };

export const CURATED_BRIEFS: readonly Brief[] = [
  {
    match: (e) => e.name === 'Open-Meteo',
    title: 'Build a 5-Day Weather Dashboard',
    goal: 'Let a user search a city, geocode it, and show a 5-day forecast (temperature range, precipitation, wind) with a °C/°F toggle.',
    edgeCases: 'an unknown city, the geocoder returning several matches, a slow or failing forecast call, and repeated searches for the same city'
  },
  {
    match: (e) => e.name === 'Pokéapi',
    title: 'Build a Pokémon Team Builder',
    goal: 'Let a user pick up to 6 Pokémon and show the team\'s combined type weaknesses and resistances.',
    edgeCases: 'a misspelled name, picking the same Pokémon twice, dual-typed Pokémon, and fetching six Pokémon without blocking the UI'
  },
  {
    match: (e) => e.name === 'REST Countries',
    title: 'Build a Country Explorer',
    goal: 'Search and filter countries by name and region, sort by population, and let users navigate between bordering countries.',
    edgeCases: 'no search results, countries with no borders or multiple currencies, and large result sets that need pagination or virtualisation'
  },
  {
    match: (e) => e.name === 'Frankfurter',
    title: 'Build a Currency Converter with Rate History',
    goal: 'Convert between currencies and chart the last 30 days of the selected pair.',
    edgeCases: 'weekends and holidays with no published rate, same-currency conversion, an unsupported currency code, and offline use via cached rates'
  },
  {
    match: (e) => e.name === 'Open Library',
    title: 'Build a Reading-List App',
    goal: 'Search books, show covers and details, and let a user save a persistent reading list.',
    edgeCases: 'books with no cover or author, very broad searches, duplicate saves, and persistence across reloads'
  },
  {
    match: (e) => e.name === 'Nager.Date',
    title: 'Build a Long-Weekend Planner',
    goal: 'For a chosen country and year, list public holidays and highlight the long weekends worth booking.',
    edgeCases: 'holidays that fall on weekends, regional-only holidays, leap years, and an unsupported country code'
  },
  {
    match: (e) => e.name === 'HackerNews',
    title: 'Build a Concurrent Hacker News Reader',
    goal: 'Show the top stories with scores and comment counts, paginated, fetching story details concurrently.',
    edgeCases: 'deleted or dead items, a story with no URL, bounded concurrency so you do not fire hundreds of requests at once, and refresh behaviour'
  },
  {
    match: (e) => e.name === 'SpaceX' && e.url.includes('r-spacex'),
    title: 'Build a Launch Statistics Dashboard',
    goal: 'Show launch success rate by rocket and by year with a clear, readable chart.',
    edgeCases: 'upcoming launches with no outcome yet, rockets with very few launches, and missing or null fields in the response'
  },
  {
    match: (e) => e.name === 'Open Trivia',
    title: 'Build a Trivia Quiz Game',
    goal: 'Run a timed quiz with selectable category and difficulty, tracking score across rounds using a session token.',
    edgeCases: 'HTML entities in questions, the API running out of unique questions for a token, rate limiting (one request per ~5s per IP), and shuffled answer order'
  },
  {
    match: (e) => e.name === 'CoinGecko',
    title: 'Build a Crypto Price Tracker',
    goal: 'Show current prices and 24h change for a watchlist of coins, refreshing on an interval.',
    edgeCases: 'HTTP 429 rate limiting on the free tier (back off, do not hammer), stale data indicators, and an empty watchlist'
  }
];

const genericBrief = (e: PublicApiEntry): Omit<Brief, 'match'> => ({
  title: `Build Something Useful with ${e.name}`,
  goal: `Design a small, focused app or CLI that solves a real problem using the ${e.name} API (${e.description || e.category}).`,
  edgeCases: 'empty results, network failures and timeouts, unexpected response shapes, and rate limiting'
});

export function buildChallenge(entry: PublicApiEntry): Challenge {
  const brief = CURATED_BRIEFS.find((b) => b.match(entry)) ?? genericBrief(entry);

  const instructions = [
    `## ${brief.title}`,
    '',
    `**API:** [${entry.name}](${entry.url}) — ${entry.description || entry.category}`,
    `**Category:** ${entry.category} · **Auth:** none · **CORS:** ${entry.cors}`,
    '',
    '### The brief',
    brief.goal,
    '',
    '### Requirements',
    `- Use the **real ${entry.name} API** — mocked or hard-coded data earns no integration credit.`,
    '- No API key should be needed. Never commit secrets.',
    '- Handle failure explicitly (see the edge cases below).',
    '- Include a README explaining how to run it, and at least a few meaningful tests.',
    '',
    '### Edge cases we will probe',
    `Think about ${brief.edgeCases}.`,
    '',
    '### What to submit',
    '- A public GitHub repository link',
    '- A short write-up of your key design decisions and trade-offs',
    '',
    '_Note: after you submit, you may be invited to a short verification interview about your own code._'
  ].join('\n');

  const questions: ChallengeQuestion[] = [
    {
      questionText: `Does the submission genuinely integrate with the ${entry.name} API to deliver the brief? Describe the endpoints and parameters used and where in the code this happens.`,
      maxMarks: 30,
      scoringCriteria:
        `Full marks: the code calls real ${entry.name} endpoints with correct parameters, parses the responses properly, and delivers all of the brief. ` +
        'Partial marks: works for the happy path only, or delivers only part of the brief. ' +
        `Zero: ${entry.name} is not actually called (mock or hard-coded data only).`
    },
    {
      questionText: `How does the solution handle failure and unusual input? Specifically consider ${brief.edgeCases}.`,
      maxMarks: 25,
      scoringCriteria:
        'Full marks: several of the listed edge cases are handled deliberately (timeouts, non-2xx responses, empty data, rate limits) with user-visible, sensible behaviour. ' +
        'Partial marks: some error handling exists but is generic or incomplete. Zero: no error handling; the app breaks on bad input or a failed request.'
    },
    {
      questionText: 'How is the code structured, and would another engineer find it easy to read and change?',
      maxMarks: 25,
      scoringCriteria:
        'Full marks: clear separation (API client vs. logic vs. presentation), meaningful names, no obvious duplication, sensible configuration. ' +
        'Partial marks: works but is tangled or inconsistent. Zero: a single unstructured blob.'
    },
    {
      questionText: 'What testing and documentation accompany the solution?',
      maxMarks: 20,
      scoringCriteria:
        'Full marks: README with setup and usage; tests that cover real behaviour including at least one failure path; API calls isolated so tests do not depend on the network. ' +
        'Partial marks: README or tests, but thin. Zero: neither.'
    }
  ];

  return {
    title: brief.title,
    description: `${brief.goal} Built on the free ${entry.name} API — no API key required.`,
    instructions,
    questions
  };
}
