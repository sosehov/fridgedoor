// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { buildHomeFeed, type FeedItem, type Receipt } from '@fridgedoor/shared';
import i18n from '../i18n';
import { HomeScreen } from './HomeScreen';

const now = new Date('2026-12-03T12:00:00-05:00');
const ava = { id: 'ava', name: 'Ava' };
const mila = { id: 'mila', name: 'Mila' };

function post(title: string, overrides: Partial<FeedItem> = {}): FeedItem {
  return {
    id: title, kind: 'post', type: 'info', title, body: '', author: 'Mme Dubois', classNames: ['JK'],
    wholeSchool: false, children: [mila], date: null, urgent: false, done: false, media: [],
    publishedAt: '2026-12-03T09:00:00-05:00', ...overrides,
  };
}

const items = [
  post('Book your interview', { type: 'action', date: '2026-12-04T23:59:00-05:00' }),
  post('Permission form', { type: 'action', date: '2026-12-08T23:59:00-05:00', children: [ava] }),
  post('Hair day', { type: 'event', allDay: true, date: '2026-12-04T00:00:00-05:00' }),
  post('Interviews', { type: 'event', allDay: true, date: '2026-12-08T00:00:00-05:00' }),
  post('Concert', { type: 'event', date: '2026-12-10T18:30:00-05:00' }),
  post('PA day', { type: 'event', allDay: true, date: '2026-12-11T00:00:00-05:00' }),
  post('Math test', { type: 'event', date: '2026-12-14T09:00:00-05:00', children: [ava] }),
  post('Painting', { type: 'photos', publishedAt: '2026-12-03T10:00:00-05:00' }),
  post('Spelling list', { type: 'info', children: [ava], publishedAt: '2026-12-02T10:00:00-05:00', seen: true }),
];

function fee(title: string, child: typeof ava, overrides: Partial<FeedItem> & { required?: boolean } = {}): FeedItem {
  const { required = false, ...rest } = overrides;
  return post(title, {
    id: `${title}:${child.id}`, kind: 'fee', type: 'action', author: null, classNames: [], children: [child],
    date: '2026-12-10T23:59:00-05:00', amountCents: 1800,
    fee: {
      feeId: title, studentId: child.id, required,
      options: [{ name: 'Flavour', required: true, choices: [{ label: 'Butter', priceChangeCents: 0 }, { label: 'Cheddar', priceChangeCents: 50 }] }],
    },
    ...rest,
  });
}

/** Stands in for the app and the API: saves each change and re-sorts. */
function Harness({ initial, seenLog = [], payLog = [] }: { initial: FeedItem[]; seenLog?: string[][]; payLog?: unknown[] }) {
  const [list, setList] = useState(initial);
  const update = (ids: string[], change: Partial<FeedItem>) =>
    setList((l) => l.map((i) => (ids.includes(i.id) ? { ...i, ...change } : i)));
  return (
    <HomeScreen
      now={now}
      home={buildHomeFeed(list, [ava, mila], now)}
      actions={{
        setDone: (item, done) => update([item.id], { done }),
        setSkipped: (item, skipped) => update([item.id], { skipped }),
        pay: async (item, options): Promise<Receipt> => {
          payLog.push(options);
          setList((l) => l.filter((i) => i.id !== item.id));
          return {
            receiptNumber: 'DEMO-2026-0000ABCD', paidAt: now.toISOString(), totalCents: 1850,
            lines: [{ title: item.title, childName: item.children[0]!.name, options, amountCents: 1850 }],
          };
        },
      }}
      onFeedSeen={(ids) => {
        seenLog.push(ids);
        update(ids, { seen: true });
      }}
    />
  );
}

const region = (name: string) => within(screen.getByRole('region', { name }));
const titles = (name: string) => region(name).queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const click = (name: string, button: string | RegExp) => fireEvent.click(region(name).getByRole('button', { name: button }));
const tab = (name: RegExp) => screen.getByRole('tab', { name });
const openFeed = () => fireEvent.click(tab(/^Class feed/));

beforeEach(() => i18n.changeLanguage('en'));
afterEach(cleanup);

describe('tabs', () => {
  it('always opens on "To do", with the feed one tap away', () => {
    render(<Harness initial={items} />);
    expect(tab(/^To do/).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').id).toBe('panel-todo');
    expect(screen.queryByRole('region', { name: 'Class feed' })).toBeNull();
    openFeed();
    expect(screen.getByRole('tabpanel').id).toBe('panel-feed');
  });

  it('opens on "To do" again for the next visit, even if the feed was open', () => {
    const { unmount } = render(<Harness initial={items} />);
    openFeed();
    unmount();
    render(<Harness initial={items} />);
    expect(screen.getByRole('tabpanel').id).toBe('panel-todo');
  });

  it('moves between tabs with the arrow keys', () => {
    render(<Harness initial={items} />);
    fireEvent.keyDown(tab(/^To do/), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tab(/^Class feed/));
    expect(screen.getByRole('tabpanel').id).toBe('panel-feed');
  });

  it('keeps the urgent banner above both tabs', () => {
    const absence = post('', { kind: 'followup', type: 'action', urgent: true, author: null, classNames: [] });
    render(<Harness initial={[...items, absence]} />);
    expect(screen.getByRole('region', { name: 'Urgent' }).compareDocumentPosition(screen.getByRole('tablist'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    openFeed();
    expect(screen.getByRole('region', { name: 'Urgent' })).toBeTruthy();
  });
});

describe('each item in one place', () => {
  it('puts actions and fees in To do, events in Coming up, and updates and photos in the feed', () => {
    render(<Harness initial={[...items, fee('Popcorn', ava)]} />);
    expect(titles('Needs you')).toEqual(['Book your interview', 'Permission form', 'Popcorn']);
    expect(titles('Coming up')).toEqual(['Hair day', 'Interviews', 'Concert']);
    openFeed();
    expect(titles('Class feed')).toEqual(['Painting', 'Spelling list']);
    expect(region('Class feed').queryByText('Action required')).toBeNull();
  });
});

describe('To do badge', () => {
  it('counts what needs the parent, and is red with "!" when something is due by tomorrow', () => {
    render(<Harness initial={items} />);
    expect(tab(/^To do/).getAttribute('aria-label')).toBe('To do, 2 items, 1 due by tomorrow');
    expect(tab(/^To do/).querySelector('.badge')).toMatchObject({ className: 'badge soon', textContent: '! 2' });
  });

  it('is plain when nothing is due that soon', () => {
    render(<Harness initial={items.slice(1)} />);
    expect(tab(/^To do/).getAttribute('aria-label')).toBe('To do, 1 item');
    expect(tab(/^To do/).querySelector('.badge')).toMatchObject({ className: 'badge', textContent: '1' });
  });
});

describe('"N new" on the class feed', () => {
  const feed = [
    post('Painting', { type: 'photos' }),
    post('Tower video', { type: 'photos' }),
    post('This week', { seen: true }),
  ];

  it('counts posts not seen yet, and clears once the feed is opened', () => {
    const seenLog: string[][] = [];
    render(<Harness initial={feed} seenLog={seenLog} />);
    expect(tab(/^Class feed/).getAttribute('aria-label')).toBe('Class feed, 2 new');
    expect(tab(/^Class feed/).textContent).toBe('Class feed2 new');
    expect(seenLog).toEqual([]); // not seen until the parent opens the tab

    openFeed();
    expect(seenLog).toEqual([['Painting', 'Tower video']]);
    expect(tab(/^Class feed/).getAttribute('aria-label')).toBe('Class feed');
    // They stay labelled "New" for the rest of the visit.
    expect(region('Class feed').getAllByText('New')).toHaveLength(2);
  });

  it('offers the feed, with its count, when there is nothing to do', () => {
    render(<Harness initial={feed} />);
    expect(region('Needs you').getByText("You're all caught up")).toBeTruthy();
    click('Needs you', 'See the class feed (2 new)');
    expect(screen.getByRole('tabpanel').id).toBe('panel-feed');
    expect(document.activeElement).toBe(tab(/^Class feed/));
  });
});

describe('action posts', () => {
  it('marks an item done, offers Undo with focus on the message, and brings the item back', () => {
    render(<Harness initial={items} />);
    click('Needs you', 'Mark done: Book your interview');
    expect(titles('Needs you')).toEqual(['Permission form']);
    expect(document.activeElement?.textContent).toBe('Marked done: Book your interview (Mila)');
    click('Needs you', 'Undo');
    expect(titles('Needs you')).toEqual(['Book your interview', 'Permission form']);
  });

  it('can be undone later from the Done list', () => {
    render(<Harness initial={[items[0]!, items[1]!, { ...items[2]!, done: true }, post('Old form', { type: 'action', done: true })]} />);
    expect(region('Needs you').getByText('Done (1)')).toBeTruthy();
    click('Needs you', 'Undo: Old form (Mila)');
    expect(titles('Needs you')).toContain('Old form');
  });

  it('says when an overdue item was due', () => {
    render(<Harness initial={[post('Contacts', { type: 'action', date: '2026-11-30T23:59:00-05:00' })]} />);
    expect(region('Needs you').getByText(/^overdue · Mon.*Nov.* 30$/)).toBeTruthy();
  });

  it('says when nothing is left, and still offers Undo', () => {
    render(<Harness initial={[items[0]!]} />);
    click('Needs you', 'Mark done: Book your interview');
    expect(region('Needs you').getByText("You're all caught up")).toBeTruthy();
    expect(region('Needs you').getByRole('button', { name: 'Undo' })).toBeTruthy();
  });
});

describe('fees', () => {
  it('have Pay, and Skip only when optional; never Mark done', () => {
    render(<Harness initial={[fee('Popcorn', ava), fee('Trip', ava, { required: true })]} />);
    expect(region('Needs you').getByRole('button', { name: 'Skip: Popcorn (Ava)' })).toBeTruthy();
    expect(region('Needs you').queryByRole('button', { name: /^Skip: Trip/ })).toBeNull();
    expect(region('Needs you').getByText(/Required/)).toBeTruthy();
    expect(region('Needs you').getAllByRole('button', { name: /^Pay/ })).toHaveLength(2);
    expect(region('Needs you').queryByRole('button', { name: /Mark done/ })).toBeNull();
  });

  it('skip one child’s fee, and undo it from the Skipped list', () => {
    render(<Harness initial={[fee('Popcorn', ava), fee('Popcorn', mila)]} />);
    click('Needs you', 'Skip: Popcorn (Ava)');
    expect(region('Needs you').getAllByRole('heading', { level: 3 }).map((h) => h.parentElement?.textContent)).toHaveLength(1);
    expect(region('Needs you').getByText('Skipped: Popcorn (Ava)')).toBeTruthy();
    expect(region('Needs you').getByText('Skipped (1)')).toBeTruthy();
    click('Needs you', 'Undo: Popcorn (Ava)');
    expect(titles('Needs you')).toEqual(['Popcorn', 'Popcorn']);
  });

  it('pay with the choices made, then show a receipt', async () => {
    const payLog: unknown[] = [];
    render(<Harness initial={[fee('Popcorn', ava)]} payLog={payLog} />);
    click('Needs you', 'Pay: Popcorn (Ava)');
    const form = within(screen.getByRole('form', { name: 'Pay for Popcorn (Ava)' }));
    const pay = form.getByRole('button', { name: /^Pay \$18\.00/ }) as HTMLButtonElement;
    expect(pay.disabled).toBe(true); // a flavour is required
    fireEvent.change(form.getByLabelText('Flavour'), { target: { value: 'Cheddar' } });
    expect(form.getByRole('button', { name: /^Pay \$18\.50/ })).toBeTruthy();
    expect(form.getByText(/no card is charged/)).toBeTruthy();
    fireEvent.click(form.getByRole('button', { name: /^Pay \$18\.50/ }));

    expect(await region('Needs you').findByText('Paid · Receipt DEMO-2026-0000ABCD')).toBeTruthy();
    expect(payLog).toEqual([{ Flavour: 'Cheddar' }]);
    expect(region('Needs you').getByText('Popcorn · Ava · Flavour: Cheddar · $18.50')).toBeTruthy();
    expect(region('Needs you').getByText("You're all caught up")).toBeTruthy();
  });

  it('say so when the payment fails, and keep the fee', async () => {
    const failing = (
      <HomeScreen
        now={now}
        home={buildHomeFeed([fee('Gift', ava, { fee: { feeId: 'g', studentId: 'ava', required: false, options: [] } })], [ava], now)}
        actions={{ setDone: () => {}, setSkipped: () => {}, pay: () => Promise.reject(new Error('402')) }}
        onFeedSeen={() => {}}
      />
    );
    render(failing);
    click('Needs you', 'Pay: Gift (Ava)');
    fireEvent.click(screen.getByRole('button', { name: /^Pay \$18\.00/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/didn’t go through/);
    expect(titles('Needs you')).toEqual(['Gift']);
  });
});

describe('Coming up', () => {
  it('highlights tomorrow, shows 3 events, then the rest on request', () => {
    render(<Harness initial={items} />);
    const tomorrow = region('Coming up').getByText('Tomorrow').closest('li')!;
    expect(tomorrow.className).toContain('tomorrow');
    expect(tomorrow.textContent).toContain('Hair day');
    click('Coming up', 'Show 2 more');
    expect(titles('Coming up')).toHaveLength(5);
    click('Coming up', 'Show less');
    expect(titles('Coming up')).toHaveLength(3);
  });
});

describe('Class feed tab', () => {
  it('filters by child and leaves the To do tab alone', () => {
    render(<Harness initial={items} />);
    openFeed();
    click('Class feed', 'Ava');
    expect(titles('Class feed')).toEqual(['Spelling list']);
    fireEvent.click(tab(/^To do/));
    expect(titles('Needs you')).toEqual(['Book your interview', 'Permission form']);
  });

  it('describes photos and shows a video’s preview and length', () => {
    const base = { id: 'm', filename: 'f', url: null, posterUrl: null, width: 800, height: 600, durationSeconds: null };
    render(
      <Harness
        initial={[
          post('Photos', {
            type: 'photos',
            media: [
              { ...base, id: 'p', kind: 'image', url: '/demo/painting.svg', alt: 'A painting' },
              { ...base, id: 'v', kind: 'video', posterUrl: '/demo/block-tower.svg', alt: 'A tower', durationSeconds: 62 },
            ],
          }),
        ]}
      />,
    );
    openFeed();
    expect(screen.getByRole('img', { name: 'A painting' }).getAttribute('src')).toBe('/demo/painting.svg');
    expect(screen.getByRole('img', { name: 'A tower' })).toBeTruthy();
    expect(screen.getByText(/Video · 1:02/)).toBeTruthy();
  });
});

describe('in French', () => {
  it('translates the tabs, badges, buttons and messages', async () => {
    await i18n.changeLanguage('fr');
    const absence = post('', { kind: 'followup', type: 'action', urgent: true, author: null, classNames: [] });
    render(<Harness initial={[...items, absence, fee('Popcorn', ava)]} />);
    expect(tab(/^À faire/).getAttribute('aria-label')).toBe('À faire, 3 éléments, 1 à faire d’ici demain');
    expect(tab(/^Fil de la classe/).getAttribute('aria-label')).toBe('Fil de la classe, 1 nouvelle');
    expect(titles('Urgent')[0]).toMatch(/^L’absence de Mila/);
    expect(region('Actions demandées').getByRole('button', { name: 'Ne pas acheter : Popcorn (Ava)' })).toBeTruthy();
    expect(region('À venir').getByText('Demain')).toBeTruthy();
    expect(region('À venir').getByRole('button', { name: 'Afficher 2 autres' })).toBeTruthy();
  });
});

describe('links in posts', () => {
  it('shows the message of an action, with its booking link clickable, in Needs you', () => {
    render(
      <Harness
        initial={[post('Book your interview', { type: 'action', date: '2026-12-04T23:59:00-05:00', body: 'Choose a time: https://example.com/interviews' })]}
      />,
    );
    const link = region('Needs you').getByRole('link', { name: /https:\/\/example\.com\/interviews/ });
    expect(link.getAttribute('href')).toBe('https://example.com/interviews');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });
});
