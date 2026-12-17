import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isOverdue, type FeedItem, type Receipt } from '@fridgedoor/shared';
import type { HomeActions } from './actions';
import { useFormat } from './format';
import { MarkDoneButton } from './ItemButton';
import { PayForm } from './PayForm';
import { LinkedText } from '../LinkedText';

type Last = { id: string; what: 'done' | 'skipped' } | { receipt: Receipt };

/** Everything the parent still has to do, each with its button, then what's done or skipped. */
export function NeedsYouList(props: {
  items: FeedItem[];
  done: FeedItem[];
  skipped: FeedItem[];
  newCount: number;
  now: Date;
  actions: HomeActions;
  onOpenFeed: () => void;
}) {
  const { items, done, skipped, newCount, now, actions, onOpenFeed } = props;
  const { t } = useTranslation();
  const f = useFormat(now);
  const [last, setLast] = useState<Last | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const message = useRef<HTMLElement>(null);

  // Shown only once the server has saved it: looked up in the lists it reloads.
  const lastItem =
    last && 'id' in last ? (last.what === 'done' ? done : skipped).find((i) => i.id === last.id) : undefined;
  const label = (item: FeedItem) => `${item.title} (${f.names(item)})`;

  // The button just pressed disappears with its row: move focus to the message about it.
  const messageKey = last && 'receipt' in last ? last.receipt.receiptNumber : lastItem?.id;
  useEffect(() => {
    if (messageKey) message.current?.focus();
  }, [messageKey]);

  const undo = (item: FeedItem) => {
    if (item.kind === 'fee') actions.setSkipped(item, false);
    else actions.setDone(item, false);
    setLast(null);
    heading.current?.focus();
  };

  return (
    <section className="panel needs-you" aria-labelledby="needs-you-title">
      <h2 id="needs-you-title" ref={heading} tabIndex={-1}>
        {t('needsYou')}
      </h2>

      <div role="status">
        {lastItem && (
          <p className="just-done">
            <span ref={message as React.RefObject<HTMLSpanElement>} tabIndex={-1}>
              {t(last && 'what' in last && last.what === 'skipped' ? 'skippedItem' : 'markedDone', { title: label(lastItem) })}
            </span>
            <button className="link-btn" onClick={() => undo(lastItem)}>
              {t('undo')}
            </button>
          </p>
        )}
        {last && 'receipt' in last && (
          <div className="receipt" ref={message as React.RefObject<HTMLDivElement>} tabIndex={-1}>
            <h3>{t('paidReceipt', { number: last.receipt.receiptNumber })}</h3>
            <ul>
              {last.receipt.lines.map((line, i) => (
                <li key={i}>
                  {[line.title, line.childName, ...Object.entries(line.options).map(([k, v]) => `${k}: ${v}`), f.money(line.amountCents)].join(' · ')}
                </li>
              ))}
            </ul>
            <p>
              <strong>{t('total', { amount: f.money(last.receipt.totalCents) })}</strong> · {f.posted(last.receipt.paidAt)}
            </p>
            <button className="link-btn" onClick={() => setLast(null)}>
              {t('close')}
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="caught-up">
          <p className="summary">{t('allCaughtUp')}</p>
          <button className="btn btn-big" onClick={onOpenFeed}>
            {newCount > 0 ? t('seeFeedNew', { count: newCount }) : t('seeFeed')}
          </button>
        </div>
      ) : (
        <ul className="rows">
          {items.map((item) => (
            <li key={item.id} className="row">
              <div className="row-text">
                <h3>{f.title(item)}</h3>
                <p className="meta">{[f.names(item), f.source(item)].join(' · ')}</p>
                {item.body && <LinkedText text={item.body} className="body row-body" />}
                <p className={isOverdue(item, now) ? 'when overdue' : 'when'}>
                  {[f.dueDetail(item), f.amount(item), item.fee?.required && t('required')].filter(Boolean).join(' · ')}
                </p>
              </div>
              {item.kind === 'fee' ? (
                paying !== item.id && (
                  <div className="row-actions">
                    <button className="btn btn-primary" aria-label={t('actionOn', { action: t('pay'), item: label(item) })} onClick={() => setPaying(item.id)}>
                      {t('pay')}
                    </button>
                    {!item.fee!.required && (
                      <button
                        className="btn"
                        aria-label={t('actionOn', { action: t('skip'), item: label(item) })}
                        onClick={() => {
                          setLast({ id: item.id, what: 'skipped' });
                          actions.setSkipped(item, true);
                        }}
                      >
                        {t('skip')}
                      </button>
                    )}
                  </div>
                )
              ) : (
                <MarkDoneButton
                  item={item}
                  actions={{
                    ...actions,
                    setDone: (i, isDone) => {
                      setLast({ id: i.id, what: 'done' });
                      actions.setDone(i, isDone);
                    },
                  }}
                />
              )}
              {paying === item.id && (
                <PayForm
                  item={item}
                  now={now}
                  actions={actions}
                  onCancel={() => setPaying(null)}
                  onPaid={(receipt) => {
                    setPaying(null);
                    setLast({ receipt });
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <UndoList title={t('doneList')} items={done} label={label} onUndo={undo} />
      <UndoList title={t('skippedList')} items={skipped} label={label} onUndo={undo} />
    </section>
  );
}

/** A folded list of finished items, each with Undo. */
function UndoList(props: { title: string; items: FeedItem[]; label: (i: FeedItem) => string; onUndo: (i: FeedItem) => void }) {
  const { t } = useTranslation();
  if (props.items.length === 0) return null;
  return (
    <details className="undo-list">
      <summary>{`${props.title} (${props.items.length})`}</summary>
      <ul className="rows">
        {props.items.map((item) => (
          <li key={item.id} className="row">
            <span className="row-text">{props.label(item)}</span>
            <button className="btn" aria-label={t('actionOn', { action: t('undo'), item: props.label(item) })} onClick={() => props.onUndo(item)}>
              {t('undo')}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
