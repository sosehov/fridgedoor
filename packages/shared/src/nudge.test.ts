import { describe, expect, it } from 'vitest';
import { needsActionNudge } from './nudge';

const info = (text: string) => needsActionNudge('info', text, '');

describe('the "Make it Action required?" nudge', () => {
  it('asks about Info and Photos posts with action words, in English', () => {
    for (const text of ['Book your interview', 'Please SIGN UP for a slot', 'sign-up sheet', 'Register by Friday',
      'Permission form attached', 'Pay online', 'Forms are due Monday', 'Deadline is Friday', 'RSVP please']) {
      expect(info(text), text).toBe(true);
    }
  });

  it('asks in French, with or without accents', () => {
    for (const text of ['Réservez votre rencontre', 'reservez un créneau', 'Inscrivez votre enfant', 'Le formulaire d’autorisation',
      'À remettre vendredi', 'Payez en ligne', 'Date limite : vendredi', 'au plus tard le 12']) {
      expect(info(text), text).toBe(true);
    }
  });

  it('asks when there is a link, in the title or the body', () => {
    expect(needsActionNudge('info', 'Interviews', 'Slots: https://example.com/slots')).toBe(true);
    expect(needsActionNudge('photos', 'Our trip', 'More at www.example.com')).toBe(true);
  });

  it('does not ask for words that only contain an action word', () => {
    for (const text of ['Our Facebook page', 'New uniforms', 'A formidable effort', 'Payday treats', 'Bookshelf corner', 'Inform yourself',
      'Une performance formidable']) {
      expect(info(text), text).toBe(false);
    }
  });

  it('does not ask about posts that are already Action required or Event, or have no type yet', () => {
    expect(needsActionNudge('action', 'Book your interview', '')).toBe(false);
    expect(needsActionNudge('event', 'Sign up at the door', '')).toBe(false);
    expect(needsActionNudge(null, 'Book your interview', '')).toBe(false);
  });
});
