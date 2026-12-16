import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { FeedItem, Receipt } from '@fridgedoor/shared';
import type { HomeActions } from './actions';
import { useFormat } from './format';

/** Opens under a fee: the choices to make, the total, and a (demo) payment button. */
export function PayForm(props: {
  item: FeedItem;
  now: Date;
  actions: HomeActions;
  onPaid: (receipt: Receipt) => void;
  onCancel: () => void;
}) {
  const { item, now, actions, onPaid, onCancel } = props;
  const { t } = useTranslation();
  const f = useFormat(now);
  const options = item.fee!.options;
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const total =
    item.amountCents! +
    options.reduce((sum, o) => sum + (o.choices.find((c) => c.label === chosen[o.name])?.priceChangeCents ?? 0), 0);
  const ready = options.every((o) => !o.required || chosen[o.name]);
  const id = (name: string) => `pay-${item.id}-${name}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      onPaid(await actions.pay(item, chosen));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <form className="pay-form" onSubmit={submit} aria-label={t('payFor', { title: item.title, name: f.names(item) })}>
      {options.map((o) => (
        <label key={o.name} htmlFor={id(o.name)} className="field">
          {o.name}
          <select
            id={id(o.name)}
            required={o.required}
            value={chosen[o.name] ?? ''}
            onChange={(e) => setChosen({ ...chosen, [o.name]: e.target.value })}
          >
            <option value="">{t('choose')}</option>
            {o.choices.map((c) => (
              <option key={c.label} value={c.label}>
                {c.priceChangeCents ? `${c.label} (${c.priceChangeCents > 0 ? '+' : ''}${f.money(c.priceChangeCents)})` : c.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <p className="demo-note">{t('demoPayNote')}</p>
      {failed && <p className="pay-failed" role="alert">{t('payFailed')}</p>}
      <div className="row-actions">
        <button type="submit" className="btn btn-primary" disabled={!ready || busy}>
          {t('payAmount', { amount: f.money(total) })}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
