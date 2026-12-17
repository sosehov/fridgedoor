import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { daysUntil, previewComingUp, type FeedItem } from '@fridgedoor/shared';
import { useFormat } from './format';
import { LinkedText } from '../LinkedText';

export function ComingUpCard({ items, now }: { items: FeedItem[]; now: Date }) {
  const { t } = useTranslation();
  const f = useFormat(now);
  const [open, setOpen] = useState(false);
  const { visible, hiddenCount } = previewComingUp(items, open);

  return (
    <section className="panel coming-up" aria-labelledby="coming-up-title">
      <h2 id="coming-up-title">{t('comingUp')}</h2>
      {items.length === 0 && <p className="summary">{t('nothingComingUp')}</p>}
      <ul className="events" id="coming-up-list">
        {visible.map((item) => (
          <li key={item.id} className={daysUntil(item.date!, now) === 1 ? 'event tomorrow' : 'event'}>
            <span className="event-day">{f.day(item.date!)}</span>
            <div className="row-text">
              <h3>{item.title}</h3>
              <p className="meta">{[!item.allDay && f.time(item.date!), f.names(item)].filter(Boolean).join(' · ')}</p>
              {item.body && (
                <details className="event-details">
                  <summary>{t('details')}</summary>
                  <LinkedText text={item.body} />
                </details>
              )}
            </div>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <button className="link-btn" aria-expanded={open} aria-controls="coming-up-list" onClick={() => setOpen(!open)}>
          {open ? t('showLess') : t('showMore', { count: hiddenCount })}
        </button>
      )}
    </section>
  );
}
