import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';
import './i18nForTests'; // Import mock i18n configuration for tests

// Pin the clock before the convention so the countdown badge is always rendered.
const RealDate = Date;
const FIXED_NOW = new RealDate(2026, 11, 24, 12, 0, 0).getTime();

beforeAll(() => {
  global.Date = class extends RealDate {
    constructor(...args) {
      if (args.length === 0) {
        super(FIXED_NOW);
      } else {
        super(...args);
      }
    }

    static now() {
      return FIXED_NOW;
    }
  };
});

afterAll(() => {
  global.Date = RealDate;
});

test('renders the approved homepage introduction in order', async () => {
  render(<App />);

  const headings = await screen.findAllByRole('heading');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

  const convention = headings.find((heading) => heading.textContent.includes('conference2027.title'));
  const mission = screen.getByRole('heading', { name: 'Our Mission' });
  const whyJoin = screen.getByRole('heading', { name: 'Why Join NAACUS' });
  const benefits = screen.getByRole('heading', { name: 'Membership Benefits' });
  const ministries = screen.getByRole('heading', { name: 'Ministries' });
  const testimonials = screen.getByRole('heading', { name: 'What Our Members Say' });

  expect(convention.compareDocumentPosition(mission) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(mission.compareDocumentPosition(whyJoin) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(whyJoin.compareDocumentPosition(benefits) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(benefits.compareDocumentPosition(ministries) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(ministries.compareDocumentPosition(testimonials) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('renders the three approved hero actions without unsupported scale claims', async () => {
  const { container } = render(<App />);
  const hero = container.querySelector('#home');

  expect(await within(hero).findByRole('button', { name: 'Become a Member' })).toBeInTheDocument();
  expect(within(hero).getByRole('button', { name: 'Explore Our Ministries' })).toBeInTheDocument();
  expect(within(hero).getByRole('link', { name: /days to the National Conference/i })).toHaveAttribute('href', '/2027');
  expect(screen.getByRole('link', { name: /get updates/i })).toHaveAttribute(
    'href',
    'mailto:info@naacus.org?subject=NAACUS%202027%20National%20Conference%20updates',
  );
  expect(screen.queryByText(/thousands|10,000\+|50\+|100\+|25\+/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /stay updated/i })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /get in touch/i })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'info@naacus.org' })).not.toHaveLength(0);
  screen.getAllByRole('link', { name: 'info@naacus.org' }).forEach((link) => {
    expect(link).toHaveAttribute('href', 'mailto:info@naacus.org');
  });
  expect(screen.queryByRole('button', { name: /send message/i })).not.toBeInTheDocument();
});

test('renders website title', async () => {
  render(<App />);
  const titleElements = await screen.findAllByText('NAACUS');
  expect(titleElements.length).toBeGreaterThan(0);
});

describe('Conference 2027 entry points', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  test('homepage band links to the conference page', async () => {
    render(<App />);

    const detailsLinks = await screen.findAllByRole('link', { name: /view conference details/i });
    expect(detailsLinks.length).toBeGreaterThan(0);
    detailsLinks.forEach((link) => expect(link).toHaveAttribute('href', '/2027'));
  });

  test('hero countdown badge opens /2027 with a single h1', async () => {
    const { container } = render(<App />);
    const hero = container.querySelector('#home');

    fireEvent.click(await within(hero).findByRole('link', { name: /days to the National Conference/i }));

    expect(window.location.pathname).toBe('/2027');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveAttribute('id', 'convention-2027-page-title');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  test('/convention-2027 redirects to /2027', async () => {
    window.history.pushState({}, '', '/convention-2027');
    render(<App />);

    expect(await screen.findByRole('heading', { level: 1 })).toHaveAttribute('id', 'convention-2027-page-title');
    expect(window.location.pathname).toBe('/2027');
  });
});
