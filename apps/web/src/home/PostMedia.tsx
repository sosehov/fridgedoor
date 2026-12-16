import { useTranslation } from 'react-i18next';
import type { MediaItem } from '@fridgedoor/shared';

export function PostMedia({ media }: { media: MediaItem[] }) {
  if (media.length === 0) return null;
  return (
    <ul className={media.length === 1 ? 'media single' : 'media'}>
      {media.map((m) => (
        <li key={m.id}>
          <Media media={m} />
        </li>
      ))}
    </ul>
  );
}

function Media({ media }: { media: MediaItem }) {
  const { t } = useTranslation();
  if (media.kind === 'file') {
    return media.url ? <a className="file" href={media.url}>{media.filename}</a> : <span className="file">{media.filename}</span>;
  }

  const src = media.kind === 'video' ? media.posterUrl : media.url;
  const image = src && (
    <img
      src={src}
      alt={media.alt ?? media.filename}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading="lazy"
    />
  );
  if (media.kind === 'image') return image || <span className="file">{media.alt ?? media.filename}</span>;

  // Preview only: videos can't play until there is file storage, so this isn't a button.
  return (
    <figure className="video">
      {image}
      <figcaption>
        {t('video')}
        {media.durationSeconds !== null && ` · ${duration(media.durationSeconds)}`} · {t('videoComingSoon')}
      </figcaption>
    </figure>
  );
}

function duration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
