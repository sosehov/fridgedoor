import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isOverdue, type FeedItem, type HomeFeed } from '@fridgedoor/shared';
import { api, type DemoUser } from './api';

export function App() {
  const { t, i18n } = useTranslation();
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [userId, setUserId] = useState<string | null>(localStorage.getItem('demoUser'));
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [error, setError] = useState(false);
  const [childFilter, setChildFilter] = useState<string>('all');

  useEffect(() => {
    api
      .demoUsers()
      .then((list) => {
        setUsers(list);
        const parents = list.filter((u) => u.roles.includes('parent'));
        if (!list.some((u) => u.id === userId)) setUserId(parents[0]?.id ?? null);
      })
      .catch(() => setError(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(() => {
    if (!userId) return;
    localStorage.setItem('demoUser', userId);
    api
      .home(userId)
      .then((f) => {
        setFeed(f);
        setError(false);
      })
      .catch(() => setError(true));
  }, [userId]);
  useEffect(load, [load]);

  const toggleLang = () => {
    const next = i18n.language === 'fr' ? 'en' : 'fr';
    void i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
    document.documentElement.lang = next;
  };

  const markDone = async (item: FeedItem, done: boolean) => {
    if (!userId) return;
    await api.setDone(userId, item.id, done);
    load();
  };

  const children = useMemo(() => {
    const map = new Map<string, string>();
    if (feed) for (const item of Object.values(feed).flat()) for (const c of item.children) map.set(c.id, c.name);
    return [...map.entries()];
  }, [feed]);

  const show = (list: FeedItem[]) =>
    childFilter === 'all' ? list : list.filter((i) => i.children.some((c) => c.id === childFilter));

  return (
    <div className="app">
      <p className="demo-banner">{t('demoBanner')}</p>
      <header className="top">
        <div className="top-row">
          <h1 className="brand">{t('appName')}</h1>
          <button className="link-btn" onClick={toggleLang} lang={i18n.language === 'fr' ? 'en' : 'fr'}>
            {t('language')}
          </button>
        </div>
        <label className="view-as">
          {t('viewAs')}
          <select value={userId ?? ''} onChange={(e) => setUserId(e.target.value)}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.roles.join(', ')})
              </option>
            ))}
          </select>
        </label>
        {children.length > 1 && (
          <div className="pills" role="group" aria-label={t('filterByChild')}>
            {[['all', t('all')] as const, ...children].map(([id, name]) => (
              <button key={id} className="pill" aria-pressed={childFilter === id} onClick={() => setChildFilter(id)}>
                {name}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="sections">
        {error && <p className="notice">{t('error')}</p>}
        {!feed && !error && <p className="notice">{t('loading')}</p>}
        {feed && children.length === 0 && <p className="notice">{t('noChildren')}</p>}
        {feed && children.length > 0 && (
          <>
            {show(feed.urgent).length > 0 && (
              <Section title={t('urgent')} tone="urgent">
                {show(feed.urgent).map((i) => <Card key={i.id} item={i} />)}
              </Section>
            )}
            <Section title={`${t('actionRequired')} · ${show(feed.actionRequired).length}`} tone="action">
              {show(feed.actionRequired).length === 0 ? (
                <p className="caught-up">{t('allCaughtUp')}</p>
              ) : (
                show(feed.actionRequired).map((i) => <Card key={i.id} item={i} onDone={markDone} />)
              )}
            </Section>
            <Section title={t('comingUp')} tone="event">
              {show(feed.comingUp).map((i) => <Card key={i.id} item={i} />)}
            </Section>
            <Section title={t('everythingElse')} tone="other">
              {show(feed.everythingElse).map((i) => <Card key={i.id} item={i} />)}
            </Section>
            {show(feed.done).length > 0 && (
              <Section title={t('done')} tone="other">
                {show(feed.done).map((i) => <Card key={i.id} item={i} onDone={markDone} />)}
              </Section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Section(props: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className={`section ${props.tone}`}>
      <h2>{props.title}</h2>
      {props.children}
    </section>
  );
}

function Card({ item, onDone }: { item: FeedItem; onDone?: (item: FeedItem, done: boolean) => void }) {
  const { t, i18n } = useTranslation();
  const overdue = isOverdue(item);
  const locale = i18n.language === 'fr' ? 'fr-CA' : 'en-CA';
  const dateText = item.date
    ? new Date(item.date).toLocaleString(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        ...(item.type === 'event' && !item.allDay ? { hour: 'numeric', minute: '2-digit' } : {}),
      })
    : null;
  const money =
    item.amountCents !== undefined
      ? new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' }).format(item.amountCents / 100)
      : null;

  return (
    <article className={`card type-${item.kind === 'fee' ? 'fee' : item.type}${item.done ? ' is-done' : ''}`}>
      <div className="card-meta">
        <span className="tag">{item.kind === 'fee' ? t('payment') : t(`type_${item.type}`)}</span>
        <span>
          {item.children.map((c) => c.name).join(', ')}
          {item.context ? ` · ${item.context}` : ''}
        </span>
      </div>
      <h3>{item.title}</h3>
      <div className="card-foot">
        <span className={overdue ? 'date overdue' : 'date'}>
          {overdue && `${t('overdue')} · `}
          {dateText && (item.type === 'action' ? t('due', { date: dateText }) : dateText)}
          {money && ` · ${money}${item.amountMayVary ? ` (${t('mayVary')})` : ''}`}
        </span>
        {item.kind === 'fee' && (
          <button className="btn" disabled title={t('payComingSoon')}>
            {t('pay')}
          </button>
        )}
        {item.kind === 'post' && item.type === 'action' && onDone && (
          <button className="btn" onClick={() => onDone(item, !item.done)}>
            {item.done ? t('undo') : t('markDone')}
          </button>
        )}
      </div>
    </article>
  );
}
