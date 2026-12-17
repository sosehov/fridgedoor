import { hasLink } from './links';
import type { PostType } from './types';

/**
 * Words that usually mean parents have to do something. Written without
 * accents: the text is compared without accents too, so "réservez" and
 * "reservez" both match. Spaces also match hyphens ("sign-up").
 */
export const ACTION_WORDS = {
  en: ['book', 'booking', 'sign up', 'signup', 'register', 'registration', 'form', 'forms', 'permission', 'pay', 'payment', 'due', 'deadline', 'rsvp'],
  fr: [
    'reserver', 'reservez', 'reservation', 'inscrire', 'inscrivez', 'inscription', 'formulaire', 'formulaires',
    'autorisation', 'permission', 'payer', 'payez', 'paiement', 'date limite', 'a remettre', 'au plus tard',
  ],
};

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[’‘]/g, "'").toLowerCase();

const WORDS = new RegExp(
  `(?<![\\p{L}\\p{N}])(${[...ACTION_WORDS.en, ...ACTION_WORDS.fr].map((w) => w.replace(/ /g, '[\\s-]+')).join('|')})(?![\\p{L}\\p{N}])`,
  'u',
);

/**
 * The "Make it Action required?" nudge (US-04): an Info or Photos post that
 * contains a link or a word like "book", "sign up", "form" or "pay" (English
 * or French) probably asks parents to do something. It errs on the side of
 * asking: a needless question costs one tap, a missed deadline is what this
 * app exists to prevent.
 */
export function needsActionNudge(type: PostType | null, title: string, body: string): boolean {
  if (type !== 'info' && type !== 'photos') return false;
  const text = `${title}\n${body}`;
  return hasLink(text) || WORDS.test(normalize(text));
}
