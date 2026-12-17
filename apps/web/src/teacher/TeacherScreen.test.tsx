// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { TeacherClass, TeacherPost } from '@fridgedoor/shared';
import type { SavePost } from '../api';
import i18n from '../i18n';
import { TeacherScreen } from './TeacherScreen';

const now = new Date('2026-12-03T12:00:00-05:00');
const grade3 = { id: 'g3', name: 'Grade 3 · Room 12' };
const grade1 = { id: 'g1', name: 'Grade 1 · Room 4' };

/** Stands in for the API: keeps the posts and records what was sent. */
function Harness({ classes = [grade3, grade1], sent }: { classes?: TeacherClass[]; sent: SavePost[] }) {
  const [posts, setPosts] = useState<TeacherPost[]>([]);
  const save = async (post: SavePost, id?: string): Promise<TeacherPost> => {
    sent.push(post);
    const saved: TeacherPost = {
      ...post, type: post.type!, id: id ?? `p${sent.length}`, status: post.publish ? 'published' : 'draft',
      classNames: classes.filter((c) => post.classIds.includes(c.id)).map((c) => c.name),
      publishedAt: post.publish ? now.toISOString() : null, updatedAt: now.toISOString(),
    };
    setPosts((list) => [saved, ...list.filter((p) => p.id !== saved.id)]);
    return saved;
  };
  return <TeacherScreen classes={classes} posts={posts} onSave={save} now={now} />;
}

const form = () => within(screen.getByRole('form', { name: /New post|Edit draft/ }));
const type = (name: RegExp) => fireEvent.click(form().getByRole('radio', { name }));
const type_ = (label: string, value: string) => fireEvent.change(form().getByLabelText(label), { target: { value } });
const press = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

beforeEach(() => i18n.changeLanguage('en'));
afterEach(cleanup);

describe('teacher creates a typed post', () => {
  it('must choose a type before saving or publishing', async () => {
    const sent: SavePost[] = [];
    render(<Harness sent={sent} />);
    type_('Title', 'Library day');
    await press('Publish');
    expect(sent).toEqual([]);
    expect(screen.getByText('Choose what kind of post it is.')).toBeTruthy();
    expect(document.activeElement).toBe(form().getAllByRole('radio')[0]);
  });

  it('blocks publishing an action without a due date, highlights the date and moves there', async () => {
    const sent: SavePost[] = [];
    render(<Harness sent={sent} />);
    type(/Action required/);
    type_('Title', 'Pizza lunch form');
    fireEvent.click(form().getByRole('checkbox', { name: grade3.name }));
    await press('Publish');
    expect(sent).toEqual([]);
    const date = form().getByLabelText('Due date');
    expect(date.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(date.getAttribute('aria-describedby')!)!.textContent).toMatch(/need a due date/);
    expect(document.activeElement).toBe(date);

    type_('Due date', '2026-12-10');
    await press('Publish');
    expect(sent).toEqual([
      { type: 'action', title: 'Pizza lunch form', body: '', classIds: ['g3'], date: '2026-12-10', time: null, publish: true, nudgeDeclined: false },
    ]);
    expect(screen.getByRole('status').textContent).toMatch('Published: Pizza lunch form');
    expect(within(screen.getByRole('region', { name: 'My posts' })).getByText('due Thu, Dec 10')).toBeTruthy();
  });

  it('posts to several classes at once, and needs at least one', async () => {
    const sent: SavePost[] = [];
    render(<Harness sent={sent} />);
    type(/Info/);
    type_('Title', 'Library day is Tuesday');
    await press('Publish');
    expect(screen.getByText('Choose at least one class.')).toBeTruthy();
    fireEvent.click(form().getByRole('checkbox', { name: grade3.name }));
    fireEvent.click(form().getByRole('checkbox', { name: grade1.name }));
    await press('Publish');
    expect(sent[0]!.classIds).toEqual(['g3', 'g1']);
  });

  it('ticks the class already when the teacher has only one', () => {
    render(<Harness classes={[grade3]} sent={[]} />);
    expect((form().getByRole('checkbox', { name: grade3.name }) as HTMLInputElement).checked).toBe(true);
  });

  it('saves a draft without a date, then publishes it later from My posts', async () => {
    const sent: SavePost[] = [];
    render(<Harness classes={[grade3]} sent={sent} />);
    type(/Event/);
    type_('Title', 'Winter concert');
    await press('Save draft');
    expect(sent[0]).toMatchObject({ publish: false, date: null });
    expect(screen.getByRole('status').textContent).toMatch('Draft saved: Winter concert');

    // "Publish" on the draft opens it and asks for what's missing.
    await press('Publish: Winter concert');
    expect(sent).toHaveLength(1);
    expect(form().getByLabelText('Date').getAttribute('aria-invalid')).toBe('true');
    type_('Date', '2026-12-17');
    type_('Time', '18:30');
    await press('Publish');
    expect(sent[1]).toMatchObject({ type: 'event', date: '2026-12-17', time: '18:30', publish: true });
    expect(within(screen.getByRole('region', { name: 'My posts' })).getByText('Thu, Dec 17, 6:30 p.m.')).toBeTruthy();
  });
});

describe('the "Make it Action required?" nudge', () => {
  const infoWithSignUp = () => {
    type(/Info/);
    type_('Title', 'Volunteers');
    type_('Message', 'Please sign up at https://example.com/volunteer');
  };

  it('asks when an Info post looks like an action; Yes switches to Action required and asks for the date', async () => {
    const sent: SavePost[] = [];
    render(<Harness classes={[grade3]} sent={sent} />);
    infoWithSignUp();
    await press('Publish');
    expect(sent).toEqual([]);
    const nudge = screen.getByRole('alertdialog', { name: /Make it Action required\?/ });
    expect(document.activeElement).toBe(within(nudge).getByRole('button', { name: 'Yes, add a date' }));

    await press('Yes, add a date');
    expect((form().getByRole('radio', { name: /Action required/ }) as HTMLInputElement).checked).toBe(true);
    expect(document.activeElement).toBe(form().getByLabelText('Due date'));
    expect(sent).toEqual([]);
  });

  it('No publishes as is, and says the nudge was declined', async () => {
    const sent: SavePost[] = [];
    render(<Harness classes={[grade3]} sent={sent} />);
    infoWithSignUp();
    await press('Publish');
    await press('No, publish as is');
    expect(sent).toMatchObject([{ type: 'info', publish: true, nudgeDeclined: true }]);
  });

  it('does not ask about a plain update, or when saving a draft', async () => {
    const sent: SavePost[] = [];
    render(<Harness classes={[grade3]} sent={sent} />);
    infoWithSignUp();
    await press('Save draft');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    type(/Photos/);
    type_('Title', 'Painting morning');
    type_('Message', 'Look at these colours!');
    await press('Publish');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(sent).toHaveLength(2);
  });

  it('asks in French', async () => {
    render(<Harness classes={[grade3]} sent={[]} />);
    await act(() => i18n.changeLanguage('fr'));
    fireEvent.click(screen.getByRole('radio', { name: /^Info/ }));
    fireEvent.change(screen.getByLabelText('Titre'), { target: { value: 'Rencontres' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Réservez votre créneau' } });
    await press('Publier');
    expect(screen.getByRole('alertdialog', { name: /En faire une publication « À faire »\?/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Oui, ajouter une date' })).toBeTruthy();
  });
});
