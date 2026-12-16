import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FeedItem, HomeFeed } from '@fridgedoor/shared';
import type { HomeActions } from './home/actions';
import { api, type DemoUser } from './api';
import { HomeScreen } from './home/HomeScreen';

export function App() {
  const { t, i18n } = useTranslation();
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [userId, setUserId] = useState<string | null>(localStorage.getItem('demoUser'));
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [error, setError] = useState(false);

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
        setHome(f);
        setError(false);
      })
      .catch(() => setError(true));
  }, [userId]);
  useEffect(load, [load]);

  // An app left open overnight would still say "tomorrow": refresh when the parent comes back to it.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  const toggleLang = () => {
    const next = i18n.language === 'fr' ? 'en' : 'fr';
    void i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
    document.documentElement.lang = next;
  };

  /** Saves a change, then reloads the home screen. */
  const save = async (change: Promise<unknown>) => {
    try {
      await change;
      load();
    } catch {
      setError(true);
    }
  };
  const actions: HomeActions = {
    setDone: (item: FeedItem, done: boolean) => userId && save(api.setDone(userId, item.id, done)),
    setSkipped: (item: FeedItem, skipped: boolean) => userId && save(api.setSkipped(userId, item.fee!, skipped)),
    pay: async (item, options) => {
      // Errors go back to the pay form, which says the payment didn't go through.
      const receipt = await api.pay(userId!, item.fee!, options);
      load();
      return receipt;
    },
  };

  const markSeen = (postIds: string[]) => {
    if (userId) api.markSeen(userId, postIds).catch(() => setError(true));
  };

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
          <select value={userId ?? ''} onChange={(e) => {
              setHome(null);
              setUserId(e.target.value);
            }}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.roles.join(', ')})
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="sections">
        {error && <p className="notice" role="alert">{t('error')}</p>}
        {!home && !error && <p className="notice">{t('loading')}</p>}
        {home && home.children.length === 0 && <p className="notice">{t('noChildren')}</p>}
        {home && home.children.length > 0 && <HomeScreen key={userId} home={home} actions={actions} onFeedSeen={markSeen} />}
      </main>
    </div>
  );
}
