import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { filterByChild, type ChildRef, type FeedItem } from '@fridgedoor/shared';
import { useFormat } from './format';
import { LinkedText } from '../LinkedText';
import { PostMedia } from './PostMedia';

/** Updates and photos (videos included), newest first. The child filter changes only this list, so it can never hide a deadline. */
export function ClassFeed(props: {
  posts: FeedItem[];
  /** Posts to label "New". */
  newIds: ReadonlySet<string>;
  childList: ChildRef[];
  now: Date;
}) {
  const { posts, newIds, childList, now } = props;
  const { t } = useTranslation();
  const [childId, setChildId] = useState<string | null>(null);
  const shown = filterByChild(posts, childId);

  return (
    <section className="feed" aria-labelledby="feed-title">
      <h2 id="feed-title">{t('classFeed')}</h2>
      {childList.length > 1 && (
        <div className="pills" role="group" aria-label={t('filterByChild')}>
          {[{ id: null, name: t('all') }, ...childList].map((c) => (
            <button key={c.id ?? 'all'} className="pill" aria-pressed={childId === c.id} onClick={() => setChildId(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 && <p className="notice">{t('noPosts')}</p>}
      {shown.map((item) => <Post key={item.id} item={item} isNew={newIds.has(item.id)} now={now} />)}
    </section>
  );
}

function Post({ item, isNew, now }: { item: FeedItem; isNew: boolean; now: Date }) {
  const { t } = useTranslation();
  const f = useFormat(now);

  return (
    <article className={`card type-${item.type}`}>
      <p className="meta">
        {isNew && <span className="tag tag-new">{t('new')}</span>}
        <span className="tag">{t(`type_${item.type}`)}</span>
        <span>
          <strong>{f.names(item)}</strong> · {f.source(item)} ·{' '}
          <time dateTime={item.publishedAt}>{f.posted(item.publishedAt)}</time>
        </span>
      </p>
      <h3>{item.title}</h3>
      {item.body && <LinkedText text={item.body} />}
      <PostMedia media={item.media} />
    </article>
  );
}
