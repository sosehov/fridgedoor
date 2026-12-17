import { useTranslation } from 'react-i18next';
import { splitLinks } from '@fridgedoor/shared';

/**
 * Post text with its web links clickable. The text is never treated as HTML:
 * React writes it as plain text, and only http/https links become links
 * (opened in a new tab, without giving that page access to this one).
 */
export function LinkedText({ text, className = 'body' }: { text: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <p className={className}>
      {splitLinks(text).map((part, i) =>
        'url' in part ? (
          <a key={i} href={part.url} target="_blank" rel="noopener noreferrer">
            {part.text}
            <span className="sr-only"> {t('opensNewTab')}</span>
          </a>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}
