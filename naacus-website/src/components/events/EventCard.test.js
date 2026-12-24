import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EventCard from './EventCard';
import FeaturedEventCard from './FeaturedEventCard';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => ({
      'conference2027.detailsCta': 'View convention details',
      'events.attendees': 'Attendees',
      'events.dates': 'Dates',
      'events.emailForUpdates': 'Email for Updates',
      'events.expectedAttendees': 'Expected Attendees',
      'events.highlights': 'Highlights',
      'events.location': 'Location',
      'events.more': 'more',
      'events.registerNow': 'Register Now',
      'events.viewDetails': 'View Details',
      'events.whatToExpect': 'What to Expect',
      'conference2027.schedule.nationalConvention': 'July 29-August 1, 2027 | National Convention by NAACUS and ACCCRUS',
    }[key] || options?.defaultValue || key),
  }),
}));

const convention = {
  id: 'convention-2027',
  year: 2027,
  title: 'NAACUS & ACCCRUS National Convention',
  description: 'Convention description',
  date: 'July 29-August 1, 2027',
  location: 'Philadelphia, Pennsylvania',
  contactEmail: 'info@naacus.org',
  registrationUrl: null,
  highlights: ['conference2027.schedule.nationalConvention'],
};

test('featured event omits absent attendees, translates highlights, and offers email updates', () => {
  render(<FeaturedEventCard event={convention} />);

  expect(screen.queryByText('Attendees')).not.toBeInTheDocument();
  expect(screen.getByText('July 29-August 1, 2027 | National Convention by NAACUS and ACCCRUS')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /register now/i })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /email for updates/i })).toHaveAttribute(
    'href',
    'mailto:info@naacus.org?subject=NAACUS%20%26%20ACCCRUS%20National%20Convention%20updates',
  );
});

test('upcoming event uses a valid registration URL when configured', () => {
  render(
    <EventCard
      event={{ ...convention, registrationUrl: 'https://example.org/register' }}
      isUpcoming
    />,
  );

  expect(screen.getByRole('link', { name: /register now/i })).toHaveAttribute(
    'href',
    'https://example.org/register',
  );
  expect(screen.queryByRole('link', { name: /email for updates/i })).not.toBeInTheDocument();
});

test('upcoming event without a valid registration URL or email renders no action', () => {
  render(
    <EventCard
      event={{ ...convention, contactEmail: null, registrationUrl: '#', highlights: [] }}
      isUpcoming
    />,
  );

  expect(screen.queryByRole('link', { name: /register now/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /email for updates/i })).not.toBeInTheDocument();
});
test('featured event links to its details page and reports each CTA', () => {
  const onCtaClick = jest.fn();
  render(
    <MemoryRouter>
      <FeaturedEventCard event={convention} detailsPath="/2027" onCtaClick={onCtaClick} />
    </MemoryRouter>,
  );

  const details = screen.getByRole('link', { name: /view convention details/i });
  expect(details).toHaveAttribute('href', '/2027');
  fireEvent.click(details);
  fireEvent.click(screen.getByRole('link', { name: /email for updates/i }));
  expect(onCtaClick.mock.calls).toEqual([['View details'], ['Get updates']]);
});
