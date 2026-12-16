// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { resources } from './i18n';

it('has the same texts in English and French', () => {
  const en = resources.en.translation;
  const fr = resources.fr.translation;
  expect(Object.keys(fr)).toEqual(Object.keys(en));
  const placeholders = (text: string) => [...text.matchAll(/{{\w+}}/g)].map((m) => m[0]);
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    expect(fr[key], key).toBeTruthy();
    expect(placeholders(fr[key]), key).toEqual(placeholders(en[key]));
  }
});
