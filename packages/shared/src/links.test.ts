import { describe, expect, it } from 'vitest';
import { hasLink, splitLinks } from './links';

const links = (text: string) => splitLinks(text).flatMap((p) => ('url' in p ? [p.url] : []));

describe('splitLinks', () => {
  it('finds http and https links and keeps the rest as plain text', () => {
    expect(splitLinks('Book here: https://example.com/book?id=7 by Friday')).toEqual([
      { text: 'Book here: ' },
      { text: 'https://example.com/book?id=7', url: 'https://example.com/book?id=7' },
      { text: ' by Friday' },
    ]);
    expect(links('Old site http://example.org too')).toEqual(['http://example.org']);
    expect(links('Port and path http://localhost:5173/x')).toEqual(['http://localhost:5173/x']);
  });

  it('leaves out the punctuation that ends the sentence', () => {
    expect(links('See https://example.com/a.')).toEqual(['https://example.com/a']);
    expect(links('(details at https://example.com/b), thanks!')).toEqual(['https://example.com/b']);
    expect(links('https://en.wikipedia.org/wiki/Moose_(animal).')).toEqual(['https://en.wikipedia.org/wiki/Moose_(animal)']);
  });

  it('never links anything but http and https', () => {
    for (const text of ['javascript:alert(1)', 'data:text/html,<b>x</b>', 'mailto:a@example.com', 'ftp://example.com', 'www.example.com', 'https://', 'https://-bad-.com', 'https://user@evil.example']) {
      expect(links(text), text).toEqual([]);
    }
  });

  it('keeps the whole text, including HTML-looking text, as text', () => {
    const text = '<img src=x onerror=alert(1)> https://example.com <b>bold</b>';
    expect(splitLinks(text).map((p) => p.text).join('')).toBe(text);
  });
});

describe('hasLink', () => {
  it('also counts links written without http', () => {
    expect(hasLink('go to www.example.com')).toBe(true);
    expect(hasLink('https://example.com')).toBe(true);
    expect(hasLink('no link here, www is not one')).toBe(false);
  });
});
