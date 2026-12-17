// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import './i18n';
import { LinkedText } from './LinkedText';

afterEach(cleanup);

it('makes http and https links clickable, in a new tab, without access to this page', () => {
  render(<LinkedText text={'Book here: https://example.com/slots?class=3. Old page: http://example.org'} />);
  const links = screen.getAllByRole('link');
  expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://example.com/slots?class=3', 'http://example.org']);
  for (const a of links) {
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
  }
  expect(links[0]!.textContent).toBe('https://example.com/slots?class=3 (opens in a new tab)');
  expect(screen.getByText(/Book here:/).textContent).toContain('. Old page: ');
});

it('never renders the text as HTML, and never links other kinds of address', () => {
  const text = '<img src=x onerror="alert(1)"> <a href="javascript:alert(2)">click</a> <b>bold</b> javascript:alert(3) data:text/html,hi';
  const { container } = render(<LinkedText text={text} />);
  expect(container.querySelector('img, b, a')).toBeNull();
  expect(container.textContent).toBe(text);
});
