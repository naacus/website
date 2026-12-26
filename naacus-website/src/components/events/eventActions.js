import { convention2027, CONVENTION_UPDATES_PATH } from '../../data/convention2027';

export const getValidRegistrationUrl = (value) => {
  if (!value) return null;

  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null;
  } catch (error) {
    return null;
  }
};

/**
 * Where "Get updates" leads for an upcoming event: the conference's "Keep me posted" box, or the
 * newsletter signup for any other event. Never an email to write.
 */
export const getUpdatesHref = (event) => {
  if (!event) return null;
  if (event.id === convention2027.id || event.pagePath === convention2027.pagePath) return CONVENTION_UPDATES_PATH;
  return event.contactEmail ? '/newsletters#subscribe' : null;
};