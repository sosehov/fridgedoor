import { useTranslation } from 'react-i18next';
import { LinkedText } from '../LinkedText';
import type { FeedItem } from '@fridgedoor/shared';
import { useFormat } from './format';
import type { HomeActions } from './actions';
import { MarkDoneButton } from './ItemButton';

export function UrgentBanner({ items, now, actions }: { items: FeedItem[]; now: Date; actions: HomeActions }) {
  const { t } = useTranslation();
  const f = useFormat(now);
  if (items.length === 0) return null;
  return (
    <section className="panel urgent" aria-labelledby="urgent-title">
      <h2 id="urgent-title">{t('urgent')}</h2>
      <ul className="rows">
        {items.map((item) => (
          <li key={item.id} className="row">
            <div className="row-text">
              <h3>{f.title(item)}</h3>
              {item.body && <LinkedText text={item.body} />}
              <p className="meta">{[f.names(item), f.source(item)].filter(Boolean).join(' · ')}</p>
              {item.date && <p className="when">{item.type === 'event' ? f.eventTime(item) : f.dueDetail(item)}</p>}
            </div>
            <MarkDoneButton item={item} actions={actions} />
          </li>
        ))}
      </ul>
    </section>
  );
}
