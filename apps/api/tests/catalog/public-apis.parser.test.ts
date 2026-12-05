import { describe, expect, it } from 'vitest';
import {
  isKeylessHttps,
  parsePublicApisReadme,
  slugifyCategory
} from '../../src/modules/catalog/public-apis.parser';

const SAMPLE = `
# Intro
### Index
* [Weather](#weather)

### Weather
API | Description | Auth | HTTPS | CORS |
|:---|:---|:---|:---|:---|
| [Weatherstack](https://weatherstack.com/?utm_source=x) | Real-Time & Historical World Weather Data API | \`apiKey\` | Yes | Unknown |
| [Open-Meteo](https://open-meteo.com/) | Free weather API | No | Yes | Yes |
| [7Timer!](http://www.7timer.info/doc.php) | Astroweather | No | No | Unknown |

### Art & Design
API | Description | Auth | HTTPS | CORS |
|:---|:---|:---|:---|:---|
| [Art Institute](https://api.artic.edu/docs/) | Art | No | Yes | Yes |
| [Broken row](not-a-link) | no link | No | Yes | Yes |
| [Short](https://x.test) | only three cells | No |
`;

describe('parsePublicApisReadme', () => {
  const entries = parsePublicApisReadme(SAMPLE);

  it('parses valid rows under their category and skips malformed ones', () => {
    expect(entries.map((e) => e.name)).toEqual([
      'Weatherstack',
      'Open-Meteo',
      '7Timer!',
      'Art Institute'
    ]);
  });

  it('normalises auth, https and cors', () => {
    const meteo = entries.find((e) => e.name === 'Open-Meteo')!;
    expect(meteo).toMatchObject({ auth: 'none', https: true, cors: 'yes', category: 'Weather' });
    expect(entries.find((e) => e.name === 'Weatherstack')).toMatchObject({
      auth: 'apiKey',
      cors: 'unknown'
    });
  });

  it('isKeylessHttps keeps only credential-free HTTPS APIs', () => {
    expect(entries.filter(isKeylessHttps).map((e) => e.name)).toEqual(['Open-Meteo', 'Art Institute']);
  });
});

describe('slugifyCategory', () => {
  it('produces stable url-safe slugs', () => {
    expect(slugifyCategory('Art & Design')).toBe('art-and-design');
    expect(slugifyCategory('Science & Math')).toBe('science-and-math');
    expect(slugifyCategory('Open Data')).toBe('open-data');
  });
});
