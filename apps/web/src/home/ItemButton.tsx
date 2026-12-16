import { useTranslation } from 'react-i18next';
import type { FeedItem } from '@fridgedoor/shared';
import type { HomeActions } from './actions';

/** "Mark done" for action posts. Nothing for other items. */
export function MarkDoneButton({ item, actions }: { item: FeedItem; actions: HomeActions }) {
  const { t } = useTranslation();
  if (item.kind !== 'post' || item.type !== 'action') return null;
  return (
    // The label names the item, as a screen reader may list several of these buttons.
    <button className="btn" aria-label={t('actionOn', { action: t('markDone'), item: item.title })} onClick={() => actions.setDone(item, true)}>
      {t('markDone')}
    </button>
  );
}
