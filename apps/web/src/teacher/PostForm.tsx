import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BODY_MAX,
  needsActionNudge,
  needsDate,
  POST_TYPES,
  postProblems,
  TITLE_MAX,
  type PostInput,
  type PostProblem,
  type PostType,
  type TeacherClass,
  type TeacherPost,
} from '@fridgedoor/shared';
import type { SavePost } from '../api';

interface Fields {
  type: PostType | null;
  title: string;
  body: string;
  classIds: string[];
  date: string;
  time: string;
  allDay: boolean;
}

const empty = (classes: TeacherClass[]): Fields => ({
  type: null,
  title: '',
  body: '',
  // Only one class: it's the one.
  classIds: classes.length === 1 ? [classes[0]!.id] : [],
  date: '',
  time: '',
  allDay: false,
});

const fromPost = (p: TeacherPost): Fields => ({
  type: p.type,
  title: p.title,
  body: p.body,
  classIds: p.classIds,
  date: p.date ?? '',
  time: p.time ?? '',
  allDay: p.type === 'event' && !!p.date && p.time === null,
});

function toInput(f: Fields, publish: boolean): PostInput {
  return {
    type: f.type,
    title: f.title,
    body: f.body,
    classIds: f.classIds,
    date: f.date || null,
    // An event with no time is all day; a draft may leave the time for later.
    time: f.type !== 'event' || f.allDay ? null : f.time || (publish ? '' : null),
  };
}

/** Which field each problem belongs to, so it can be highlighted and focused. */
const FIELD: Record<PostProblem, string> = {
  type: 'post-type',
  title: 'post-title',
  titleTooLong: 'post-title',
  bodyTooLong: 'post-body',
  classes: 'post-classes',
  date: 'post-date',
  time: 'post-time',
};

/**
 * Write a typed post (US-04). The type must be chosen; Action required and
 * Event need a date to publish; Info and Photos that look like they ask
 * parents to do something get the "Make it Action required?" question.
 */
export function PostForm(props: {
  classes: TeacherClass[];
  /** A draft to continue, or null for a new post. */
  editing: TeacherPost | null;
  /** Opened with "Publish" on a draft: try to publish straight away. */
  publishNow?: boolean;
  onSave: (post: SavePost, id?: string) => Promise<void>;
  onCancel: () => void;
}) {
  const { classes, editing, publishNow, onSave, onCancel } = props;
  const { t } = useTranslation();
  const [fields, setFields] = useState<Fields>(() => (editing ? fromPost(editing) : empty(classes)));
  const [problems, setProblems] = useState<PostProblem[]>([]);
  const [nudge, setNudge] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [focusField, setFocusField] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const nudgeYes = useRef<HTMLButtonElement>(null);
  const publishButton = useRef<HTMLButtonElement>(null);

  const set = (change: Partial<Fields>) => {
    setFields((f) => ({ ...f, ...change }));
    setFailed(false);
  };
  const has = (p: PostProblem) => problems.includes(p);

  // Move focus once the field exists (the date field appears when the type changes).
  useEffect(() => {
    if (!focusField) return;
    // A group (type, classes) focuses its first choice; a single field focuses itself.
    const field = form.current?.querySelector<HTMLElement>(`#${focusField}`);
    (field?.tagName === 'FIELDSET' ? field.querySelector<HTMLElement>('input') : field)?.focus();
    setFocusField(null);
  }, [focusField, fields.type]);

  useEffect(() => {
    if (nudge) nudgeYes.current?.focus();
  }, [nudge]);

  const save = async (publish: boolean, nudgeDeclined = false) => {
    setSaving(true);
    try {
      await onSave({ ...toInput(fields, publish), publish, nudgeDeclined }, editing?.id);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const submit = (publish: boolean) => {
    const found = postProblems(toInput(fields, publish), publish);
    setProblems(found);
    if (found.length) {
      setFocusField(FIELD[found[0]!]);
      return;
    }
    if (publish && needsActionNudge(fields.type, fields.title, fields.body)) {
      setNudge(true);
      return;
    }
    void save(publish);
  };

  // "Publish" pressed on a draft in My posts.
  const autoPublished = useRef(false);
  useEffect(() => {
    if (publishNow && !autoPublished.current) {
      autoPublished.current = true;
      submit(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishNow]);

  const makeAction = () => {
    setNudge(false);
    set({ type: 'action' });
    setProblems([]);
    setFocusField('post-date');
  };
  const closeNudge = () => {
    setNudge(false);
    publishButton.current?.focus();
  };

  const error = (id: string, ...which: PostProblem[]) => {
    const p = which.find(has);
    if (!p) return null;
    const key = p === 'date' ? (fields.type === 'event' ? 'errorDateEvent' : 'errorDateAction') : `error_${p}`;
    return (
      <p className="field-error" id={`${id}-error`}>
        {t(key, { max: p === 'titleTooLong' ? TITLE_MAX : BODY_MAX })}
      </p>
    );
  };
  const invalid = (id: string, ...which: PostProblem[]) =>
    which.some(has) ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {};
  /** Groups (fieldsets) can't be "invalid", but can point to their error message. */
  const groupError = (id: string, p: PostProblem) => (has(p) ? { 'aria-describedby': `${id}-error` } : {});

  return (
    <form
      ref={form}
      className="panel post-form"
      aria-labelledby="post-form-title"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(true);
      }}
    >
      <h2 id="post-form-title">{editing ? t('editDraft') : t('newPost')}</h2>

      <fieldset id="post-type" className={has('type') ? 'types invalid' : 'types'} {...groupError('post-type', 'type')}>
        <legend>{t('postType')}</legend>
        {POST_TYPES.map((type) => (
          <label key={type} className={`type-choice type-${type}`}>
            <input
              type="radio"
              name="type"
              value={type}
              checked={fields.type === type}
              onChange={() => set({ type })}
            />
            <span className="type-name">{t(`type_${type}`)}</span>
            <span className="type-hint">{t(`typeHint_${type}`)}</span>
          </label>
        ))}
        {error('post-type', 'type')}
      </fieldset>

      <label className="field">
        {t('postTitle')}
        <input
          id="post-title"
          value={fields.title}
          maxLength={TITLE_MAX + 50}
          onChange={(e) => set({ title: e.target.value })}
          {...invalid('post-title', 'title', 'titleTooLong')}
        />
      </label>
      {error('post-title', 'title', 'titleTooLong')}

      <label className="field">
        {t('postBody')}
        <textarea
          id="post-body"
          rows={5}
          value={fields.body}
          onChange={(e) => set({ body: e.target.value })}
          aria-describedby="post-body-hint"
          {...invalid('post-body', 'bodyTooLong')}
        />
      </label>
      <p className="hint" id="post-body-hint">{t('linksHint')}</p>
      {error('post-body', 'bodyTooLong')}

      <fieldset id="post-classes" className={has('classes') ? 'classes invalid' : 'classes'} {...groupError('post-classes', 'classes')}>
        <legend>{t('postClasses')}</legend>
        {classes.map((c) => (
          <label key={c.id} className="check">
            <input
              type="checkbox"
              checked={fields.classIds.includes(c.id)}
              onChange={(e) =>
                set({ classIds: e.target.checked ? [...fields.classIds, c.id] : fields.classIds.filter((id) => id !== c.id) })
              }
            />
            {c.name}
          </label>
        ))}
        {error('post-classes', 'classes')}
      </fieldset>

      {needsDate(fields.type) && (
        <div className="dates">
          <label className="field">
            {fields.type === 'event' ? t('eventDate') : t('dueDate')}
            <input
              id="post-date"
              type="date"
              value={fields.date}
              required
              onChange={(e) => set({ date: e.target.value })}
              {...invalid('post-date', 'date')}
            />
          </label>
          {error('post-date', 'date')}
          {fields.type === 'action' && <p className="hint">{t('dueHint')}</p>}
          {fields.type === 'event' && (
            <>
              <label className="check">
                <input type="checkbox" checked={fields.allDay} onChange={(e) => set({ allDay: e.target.checked })} />
                {t('allDay')}
              </label>
              {!fields.allDay && (
                <label className="field">
                  {t('eventTime')}
                  <input
                    id="post-time"
                    type="time"
                    value={fields.time}
                    onChange={(e) => set({ time: e.target.value })}
                    {...invalid('post-time', 'time')}
                  />
                </label>
              )}
              {error('post-time', 'time')}
            </>
          )}
        </div>
      )}

      {fields.type === 'photos' && <p className="hint">{t('photosComingSoon')}</p>}

      {failed && (
        <p className="notice" role="alert">
          {t('saveFailed')}
        </p>
      )}

      {nudge ? (
        <div
          className="nudge"
          role="alertdialog"
          aria-labelledby="nudge-question"
          onKeyDown={(e) => {
            if (e.key === 'Escape') closeNudge();
          }}
        >
          <p id="nudge-question">{t('nudgeQuestion')}</p>
          <div className="nudge-actions">
            <button type="button" ref={nudgeYes} className="btn btn-primary" onClick={makeAction}>
              {t('nudgeYes')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setNudge(false);
                void save(true, true);
              }}
            >
              {t('nudgeNo')}
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          <button ref={publishButton} type="submit" className="btn btn-primary" disabled={saving}>
            {t('publish')}
          </button>
          <button type="button" className="btn" disabled={saving} onClick={() => submit(false)}>
            {t('saveDraft')}
          </button>
          {editing && (
            <button type="button" className="link-btn" onClick={onCancel}>
              {t('cancel')}
            </button>
          )}
        </div>
      )}
      <p className="hint">{t('draftsHint')}</p>
    </form>
  );
}
