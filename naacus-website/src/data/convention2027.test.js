import { convention2027, formatConventionDateRange } from './convention2027';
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
    expect(getOpenRegistrationUrl(event, { showConvention2027Registration: false })).toBeNull();
  });

  it('stays closed when the switch is on but no valid link is set', () => {
    expect(getOpenRegistrationUrl({ registrationUrl: null }, { showConvention2027Registration: true })).toBeNull();
    expect(getOpenRegistrationUrl({ registrationUrl: 'http://insecure.example.org' }, { showConvention2027Registration: true })).toBeNull();
  });

  it('opens with the switch on and a valid https link', () => {
    expect(getOpenRegistrationUrl(event, { showConvention2027Registration: true })).toBe('https://tickets.example.org/naacus-2027');
  });
});
