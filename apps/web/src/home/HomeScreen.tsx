import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { dueSoonCount, unseenPosts, type HomeFeed } from '@fridgedoor/shared';
import { ClassFeed } from './ClassFeed';
import { ComingUpCard } from './ComingUpCard';
import type { HomeActions } from './actions';
import { NeedsYouList } from './NeedsYouList';
import { UrgentBanner } from './UrgentBanner';

type Tab = 'todo' | 'feed';

/**
 * The parent's home screen (US-07): the urgent banner, then two tabs.
 * It always opens on "To do", so actions and dates can't be missed; the class
 * feed is one tap away.
 */
export function HomeScreen(props: {
  home: HomeFeed;
  actions: HomeActions;
  /** Called with the posts that were new when the parent looked at the feed. */
  onFeedSeen: (postIds: string[]) => void;
  now?: Date;
}) {
  const { home, actions, onFeedSeen, now = new Date() } = props;
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('todo');
  // Posts that were new when the parent opened the feed during this visit: they keep their "New" label.
  const [newThisVisit, setNewThisVisit] = useState<ReadonlySet<string>>(new Set());
  const tabRefs = { todo: useRef<HTMLButtonElement>(null), feed: useRef<HTMLButtonElement>(null) };

  const unseen = unseenPosts(home.feed).filter((i) => !newThisVisit.has(i.id));
  const dueSoon = dueSoonCount(home.needsYou, now);

  // While the feed is open, anything new in it (including posts that arrive on a refresh) counts as seen.
  const unseenKey = unseen.map((i) => i.id).join();
  useEffect(() => {
    if (tab !== 'feed' || unseen.length === 0) return;
    const ids = unseen.map((i) => i.id);
    setNewThisVisit((before) => new Set([...before, ...ids]));
    onFeedSeen(ids);
  }, [tab, unseenKey]);

  const select = (next: Tab, focus = false) => {
    setTab(next);
    if (focus) tabRefs[next].current?.focus();
  };
  // Arrow keys move between tabs, as for any tab list.
  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      select(e.key === 'Home' ? 'todo' : e.key === 'End' ? 'feed' : tab === 'todo' ? 'feed' : 'todo', true);
    }
  };

  const todoLabel = [
    t('toDo'),
    t('itemCount', { count: home.needsYou.length }),
    ...(dueSoon > 0 ? [t('dueSoon', { count: dueSoon })] : []),
  ].join(', ');
  const feedLabel = [t('classFeed'), ...(unseen.length > 0 ? [t('newCount', { count: unseen.length })] : [])].join(', ');

  return (
    <>
      <UrgentBanner items={home.urgent} now={now} actions={actions} />

      <div className="tabs" role="tablist" aria-label={t('homeTabs')} onKeyDown={onKeyDown}>
        <button
          ref={tabRefs.todo}
          role="tab"
          id="tab-todo"
          aria-controls="panel-todo"
          aria-selected={tab === 'todo'}
          tabIndex={tab === 'todo' ? 0 : -1}
          aria-label={todoLabel}
          onClick={() => select('todo')}
        >
          {t('toDo')}
          {home.needsYou.length > 0 && (
            // "!" as well as red, so colour is never the only signal.
            <span className={dueSoon > 0 ? 'badge soon' : 'badge'} aria-hidden="true">
              {dueSoon > 0 && '! '}
              {home.needsYou.length}
            </span>
          )}
        </button>
        <button
          ref={tabRefs.feed}
          role="tab"
          id="tab-feed"
          aria-controls="panel-feed"
          aria-selected={tab === 'feed'}
          tabIndex={tab === 'feed' ? 0 : -1}
          aria-label={feedLabel}
          onClick={() => select('feed')}
        >
          {t('classFeed')}
          {unseen.length > 0 && (
            <span className="badge new" aria-hidden="true">
              {t('newCount', { count: unseen.length })}
            </span>
          )}
        </button>
      </div>

      {/* Both stay mounted, so "Show more" and the child filter survive switching tabs. */}
      <div role="tabpanel" id="panel-todo" aria-labelledby="tab-todo" className="tab-panel" hidden={tab !== 'todo'}>
        <NeedsYouList
          items={home.needsYou}
          done={home.done}
          skipped={home.skipped}
          newCount={unseen.length}
          now={now}
          actions={actions}
          onOpenFeed={() => select('feed', true)}
        />
        <ComingUpCard items={home.comingUp} now={now} />
      </div>
      <div role="tabpanel" id="panel-feed" aria-labelledby="tab-feed" className="tab-panel" hidden={tab !== 'feed'}>
        <ClassFeed posts={home.feed} newIds={newThisVisit} childList={home.children} now={now} />
      </div>
    </>
  );
}
