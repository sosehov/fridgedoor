/** A piece of post text: plain text, or a web link. */
export type TextPart = { text: string } | { text: string; url: string };

// Only http and https: never javascript:, data:, mailto: or anything else.
const URL_LIKE = /https?:\/\/[^\s<>"'`]+/gi;
// Punctuation that usually ends a sentence rather than the link.
const TRAILING = /[.,;:!?'"»)\]]+$/;

/**
 * Splits post text into plain text and http/https links, so the app can show
 * links as links without ever treating the text as HTML.
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_LIKE)) {
    let candidate = match[0];
    // Keep a closing bracket that belongs to the link, e.g. a Wikipedia URL "…_(film)".
    const trail = candidate.match(TRAILING)?.[0] ?? '';
    candidate = candidate.slice(0, candidate.length - trail.length);
    for (const ch of trail) {
      const open = ch === ')' ? '(' : ch === ']' ? '[' : null;
      if (open && count(candidate, open) > count(candidate, ch)) candidate += ch;
      else break;
    }
    const url = safeUrl(candidate);
    if (!url) continue;
    const start = match.index!;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push({ text: candidate, url });
    last = start + candidate.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** True when the text contains a web link (with or without http://). Used by the nudge. */
export function hasLink(text: string): boolean {
  return splitLinks(text).some((p) => 'url' in p) || /(^|[\s(])www\.[a-z0-9-]+\.[a-z]{2,}/i.test(text);
}

/** The link as written, if it starts with http:// or https:// and a host name. */
function safeUrl(candidate: string): string | null {
  return /^https?:\/\/[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:\d+)?([/?#]|$)/i.test(candidate) ? candidate : null;
}

const count = (s: string, ch: string) => s.split(ch).length - 1;
