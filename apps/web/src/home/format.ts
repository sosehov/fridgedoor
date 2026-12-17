import { useTranslation } from 'react-i18next';
import { daysUntil, isOverdue, SCHOOL_TIME_ZONE, type FeedItem } from '@fridgedoor/shared';

/** Dates, money and labels in the parent's language, always in the school's time zone. */
export function useFormat(now: Date) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'fr' ? 'fr-CA' : 'en-CA';
  const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: SCHOOL_TIME_ZONE, ...options }).format(new Date(iso));

  const date = (iso: string) => format(iso, { weekday: 'short', month: 'short', day: 'numeric' });
  const time = (iso: string) => format(iso, { hour: 'numeric', minute: '2-digit' });

  /** "Today", "Tomorrow", "Yesterday" or a date. */
  const day = (iso: string) => {
    const days = daysUntil(iso, now);
    if (days === 0) return t('today');
    if (days === 1) return t('tomorrow');
    if (days === -1) return t('yesterday');
    return date(iso);
  };

  const due = (item: FeedItem) => {
    if (!item.date) return null;
    if (isOverdue(item, now)) return t('overdue');
    const days = daysUntil(item.date, now);
    if (days === 0) return t('dueToday');
    if (days === 1) return t('dueTomorrow');
    return t('dueOn', { date: date(item.date) });
  };

  const money = (cents: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CAD' }).format(cents / 100);

  return {
    date,
    time,
    day,
    /** When something was posted, e.g. "Yesterday, 2:15 p.m." */
    posted: (iso: string) => `${day(iso)}, ${time(iso)}`,
    /** "overdue", "due tomorrow" or "due Fri, Dec 18". Null without a due date. */
    due,
    /** Like `due`, but overdue items also say when they were due. */
    dueDetail: (item: FeedItem) =>
      item.date && isOverdue(item, now) ? `${due(item)} · ${date(item.date)}` : due(item),
    /** When an event takes place, e.g. "Tomorrow" or "Thu, Dec 10, 6:30 p.m." */
    eventTime: (item: FeedItem) =>
      item.date ? (item.allDay ? day(item.date) : `${day(item.date)}, ${time(item.date)}`) : null,
    names: (item: FeedItem) => item.children.map((c) => c.name).join(', '),
    title: (item: FeedItem) =>
      item.kind === 'followup' ? t('absenceAlert', { name: item.children[0]?.name }) : item.title,
    /** Who it's from, e.g. "Mme Dubois · JK · Room 2". */
    source: (item: FeedItem) =>
      item.kind === 'fee'
        ? t('payment')
        : item.kind === 'followup'
          ? t('schoolOffice')
          : [item.author, item.wholeSchool ? t('wholeSchool') : item.classNames.join(', ')].filter(Boolean).join(' · '),
    money,
    amount: (item: FeedItem) => {
      if (item.amountCents === undefined) return null;
      return item.amountMayVary ? `${money(item.amountCents)} (${t('mayVary')})` : money(item.amountCents);
    },
  };
}
