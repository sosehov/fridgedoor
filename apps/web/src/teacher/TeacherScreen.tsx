import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { schoolDateTime, type TeacherClass, type TeacherPost } from '@fridgedoor/shared';
import type { SavePost } from '../api';
import { useFormat } from '../home/format';
import { LinkedText } from '../LinkedText';
import { PostForm } from './PostForm';

/** A teacher's screen: write a post, and see their drafts and published posts. */
export function TeacherScreen(props: {
  classes: TeacherClass[];
  posts: TeacherPost[];
  onSave: (post: SavePost, id?: string) => Promise<TeacherPost>;
  now?: Date;
}) {
  const { classes, posts, onSave, now = new Date() } = props;
  const { t } = useTranslation();
  const [editing, setEditing] = useState<{ post: TeacherPost; publishNow: boolean } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [saved, setSaved] = useState<TeacherPost | null>(null);
  const message = useRef<HTMLParagraphElement>(null);

  if (classes.length === 0) return <p className="notice">{t('noClasses')}</p>;

  const save = async (post: SavePost, id?: string) => {
    const result = await onSave(post, id);
    setSaved(result);
    setEditing(null);
    setFormKey((k) => k + 1); // a fresh, empty form
    // Let screen reader and keyboard users know it worked: the form they were in is now empty.
    setTimeout(() => message.current?.focus());
  };

  const open = (post: TeacherPost, publishNow: boolean) => {
    setSaved(null);
    setEditing({ post, publishNow });
    setFormKey((k) => k + 1);
    setTimeout(() => document.getElementById('post-form-title')?.scrollIntoView?.({ block: 'start' }));
  };

  const drafts = posts.filter((p) => p.status === 'draft');
  const published = posts.filter((p) => p.status === 'published');

  return (
    <div className="teacher">
      <div role="status">
        {saved && (
          <p className="just-done" ref={message} tabIndex={-1}>
            {t(saved.status === 'published' ? 'publishedMessage' : 'draftSavedMessage', { title: saved.title })}
          </p>
        )}
      </div>

      <PostForm
        key={formKey}
        classes={classes}
        editing={editing?.post ?? null}
        publishNow={editing?.publishNow}
        onSave={save}
        onCancel={() => {
          setEditing(null);
          setFormKey((k) => k + 1);
        }}
      />

      <section className="panel my-posts" aria-labelledby="my-posts-title">
        <h2 id="my-posts-title">{t('myPosts')}</h2>
        {posts.length === 0 && <p className="summary">{t('noPostsYet')}</p>}
        {drafts.length > 0 && (
          <PostList title={t('drafts')} posts={drafts} now={now}>
            {(post) => (
              <div className="row-actions">
                <button className="btn" aria-label={t('actionOn', { action: t('edit'), item: post.title })} onClick={() => open(post, false)}>
                  {t('edit')}
                </button>
                <button className="btn btn-primary" aria-label={t('actionOn', { action: t('publish'), item: post.title })} onClick={() => open(post, true)}>
                  {t('publish')}
                </button>
              </div>
            )}
          </PostList>
        )}
        {published.length > 0 && <PostList title={t('published')} posts={published} now={now} />}
      </section>
    </div>
  );
}

function PostList(props: { title: string; posts: TeacherPost[]; now: Date; children?: (post: TeacherPost) => React.ReactNode }) {
  const { t } = useTranslation();
  const f = useFormat(props.now);
  const when = (p: TeacherPost) => {
    if (!p.date) return null;
    const iso = schoolDateTime(p.date, p.time ?? '12:00').toISOString();
    if (p.type === 'action') return t('dueOn', { date: f.date(iso) });
    return p.time ? `${f.date(iso)}, ${f.time(iso)}` : `${f.date(iso)} · ${t('allDay')}`;
  };

  return (
    <>
      <h3 className="list-title">{props.title}</h3>
      <ul className="rows">
        {props.posts.map((p) => (
          <li key={p.id} className={`row type-${p.type}`}>
            <div className="row-text">
              <p className="meta">
                <span className="tag">{t(`type_${p.type}`)}</span>
                <span>{p.classNames.join(', ') || t('noClassYet')}</span>
              </p>
              <h4>{p.title}</h4>
              {when(p) && <p className="when">{when(p)}</p>}
              {p.body && <LinkedText text={p.body} className="body row-body" />}
            </div>
            {props.children?.(p)}
          </li>
        ))}
      </ul>
    </>
  );
}
