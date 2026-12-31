import { convention2027, formatConventionDateRange, buildConventionJsonLd } from './convention2027';
import { eventsData } from './eventsData';

describe('Convention 2027 canonical data', () => {
  test('feeds the upcoming event without unsupported publication fields', () => {
    const event = [...eventsData.upcomingEvents, ...eventsData.pastEvents]
      .find(({ id }) => id === convention2027.id);

    expect(event).toMatchObject({
      startDate: convention2027.startDate,
      endDate: convention2027.endDate,
      location: convention2027.location,
    });
    expect(event).not.toHaveProperty('attendees');
    expect(event).not.toHaveProperty('registrationLink');
  });

  test('formats the flyer-supported date range for each locale', () => {
    expect(formatConventionDateRange(convention2027.startDate, convention2027.endDate, 'en-US'))
      .toBe('July 29-August 1, 2027');
    expect(formatConventionDateRange(convention2027.startDate, convention2027.endDate, 'fr-FR'))
      .toBe('29 juillet-1 août, 2027');
  });
});
describe('getOpenRegistrationUrl (the one registration switch)', () => {
  const { getOpenRegistrationUrl } = require('./convention2027');
  const event = { registrationUrl: 'https://tickets.example.org/naacus-2027' };

  it('stays closed while the switch is off, even with a link', () => {
    expect(getOpenRegistrationUrl(event, false)).toBeNull();
  });

  it('stays closed when the switch is on but no valid link is set', () => {
    expect(getOpenRegistrationUrl({ registrationUrl: null }, true)).toBeNull();
    expect(getOpenRegistrationUrl({ registrationUrl: 'http://insecure.example.org' }, true)).toBeNull();
  });

  it('opens with the switch on and a valid https link', () => {
    expect(getOpenRegistrationUrl(event, true)).toBe('https://tickets.example.org/naacus-2027');
  });
});

describe('conference page content (from SharePoint, written at build time)', () => {
  const content = require('./websiteContent.json');
  const both = (p) => Boolean(p && p.en && p.fr);

  it('has speakers and questions in both languages', () => {
    expect(content.speakers.length).toBeGreaterThan(0);
    expect(content.faq.length).toBeGreaterThan(0);
    content.speakers.forEach((s) => {
      expect(s.name).toBeTruthy();
      expect(both(s.role) && both(s.title)).toBe(true);
    });
    content.faq.forEach((q) => {
      expect(both(q.question) && both(q.answer)).toBe(true);
      expect(q.answerOpen === null || both(q.answerOpen)).toBe(true);
    });
  });

  it('points only at speaker photos the site has', () => {
    const fs = require('fs');
    const path = require('path');
    const photos = content.speakers.map((s) => s.photo).filter(Boolean);
    photos.forEach((photo) => expect(photo).toMatch(/^\/images\/speakers\/[a-z0-9-]+$/));
    // Photos copied from SharePoint at build time (sp-12) are not committed.
    const committed = photos.filter((photo) => !/\/sp-\d+$/.test(photo));
    expect(committed.filter((photo) => !fs.existsSync(path.join(__dirname, '../../public', `${photo}.webp`)))).toEqual([]);
  });
});

describe('buildConventionJsonLd performer', () => {
  it('lists the published speakers as performers', () => {
    const ld = buildConventionJsonLd(undefined, { speakers: [{ name: ' Bishop A ' }, { name: '' }, null, { name: 'Fr. B' }] });
    expect(ld.performer).toEqual([{ '@type': 'Person', name: 'Bishop A' }, { '@type': 'Person', name: 'Fr. B' }]);
  });

  it('leaves performer out when no speaker is published', () => {
    expect(buildConventionJsonLd(undefined, {}).performer).toBeUndefined();
  });
});
