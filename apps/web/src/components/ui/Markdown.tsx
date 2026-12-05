import { Fragment, type ReactNode } from 'react';

/**
 * Minimal, dependency-free renderer for the markdown subset used in challenge briefs:
 * ##/### headings, "- " lists, **bold**, _italic_, `code`, and [links](https://…).
 * Builds React elements only — never injects raw HTML — and only allows http(s) links.
 */

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|`[^`]+`|_[^_\s][^_]*_)/g;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="rounded-sm bg-paper-3 px-1 py-0.5 font-mono text-[0.88em] text-ink">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
    if (link) {
      return (
        <a
          key={i}
          href={link[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-ink underline decoration-signal decoration-2 underline-offset-2 hover:bg-signal"
        >
          {link[1]}
        </a>
      );
    }
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks: ReactNode[] = [];
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  let para: string[] = [];
  let list: string[] = [];

  const flushPara = () => {
    if (!para.length) return;
    blocks.push(
      <p key={`p${blocks.length}`} className="leading-relaxed">
        {para.map((l, i) => (
          <Fragment key={i}>
            {i > 0 ? <br /> : null}
            {inline(l)}
          </Fragment>
        ))}
      </p>,
    );
    para = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={`l${blocks.length}`} className="space-y-1.5">
        {list.map((l, i) => (
          <li key={i} className="flex gap-3 leading-relaxed">
            <span className="mt-[0.1em] font-mono text-moss" aria-hidden>
              +
            </span>
            <span>{inline(l)}</span>
          </li>
        ))}
      </ul>,
    );
    list = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    const li = /^\s*[-*]\s+(.*)$/.exec(line);
    if (h) {
      flushPara();
      flushList();
      const level = h[1]!.length;
      blocks.push(
        level === 1 || level === 2 ? (
          <h3 key={`h${blocks.length}`} className="font-display text-[26px] leading-tight tracking-tight text-ink">
            {inline(h[2]!)}
          </h3>
        ) : (
          <h4 key={`h${blocks.length}`} className="eyebrow !text-ink">
            {inline(h[2]!)}
          </h4>
        ),
      );
    } else if (li) {
      flushPara();
      list.push(li[1]!);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();

  return <div className={['space-y-4 text-[15px] text-ink-2', className].filter(Boolean).join(' ')}>{blocks}</div>;
}
