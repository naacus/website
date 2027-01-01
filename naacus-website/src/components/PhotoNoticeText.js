import React from 'react';
import { useTranslation } from 'react-i18next';
import { WithEmail } from './registration/RegistrationParts';

// The "Photos and video" notice. The committee words it in SharePoint (Registration settings, row
// PhotoNotice, Message (English) and Message (French)); until both are filled in, the website's own
// text is used. The committee's text is shown as plain text: its line breaks start new paragraphs
// and any email address in it becomes a link.

const EMAIL = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/;

function withLinks(text) {
  return text.split(EMAIL).map((part, i) => (i % 2 === 1
    ? <a key={i} href={`mailto:${part}`}>{part}</a>
    : <React.Fragment key={i}>{part}</React.Fragment>));
}

/** notice: { en, fr } from the API, or null for the website's own text (fallbackKey). */
export default function PhotoNoticeText({ notice, fallbackKey, paragraphClassName }) {
  const { i18n } = useTranslation();
  if (!notice?.en || !notice?.fr) return <WithEmail i18nKey={fallbackKey} className={paragraphClassName} />;
  const text = (i18n.language || 'en').startsWith('fr') ? notice.fr : notice.en;
  const paragraphs = text.split(/\n\s*\n|\r?\n/).map((p) => p.trim()).filter(Boolean);
  return paragraphs.map((p, i) => (
    <span key={i} className={paragraphClassName} style={{ display: 'block', marginTop: i ? '8px' : 0 }}>{withLinks(p)}</span>
  ));
}
