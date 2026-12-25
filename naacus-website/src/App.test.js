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

test('renders the homepage sections in order, conference first', async () => {
  const { container } = render(<App />);

  expect(await screen.findByRole('heading', { level: 1 })).toHaveAttribute('id', 'home-title');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

  const order = ['home-title', 'home-conference', 'home-mission', 'home-ministries', 'home-prayers', 'home-upcoming']
    .map((id) => container.querySelector(`#${id}`));
  order.forEach((heading) => expect(heading).toBeInTheDocument());
  order.slice(1).forEach((heading, index) => {
    expect(order[index].compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

test('renders the hero actions and the conference block without unsupported scale claims', async () => {
  const { container } = render(<App />);
  const hero = (await screen.findByRole('heading', { level: 1 })).closest('section');
  const conference = container.querySelector('#home-conference').closest('section');

  expect(within(hero).getByRole('link', { name: 'hero.ctaMember' })).toHaveAttribute('href', '/membership');
  expect(within(hero).getByRole('link', { name: 'hero.ctaMinistries' })).toHaveAttribute('href', '/fellowship-ministries');
  // Registration is switched off: the main button asks for conference updates by email, never "Register now".
  expect(within(conference).getByRole('link', { name: /conference2027\.updatesCta/ })).toHaveAttribute('href', expect.stringMatching(/^mailto:info@naacus\.org/));
  expect(within(conference).queryByRole('link', { name: 'conference2027.registerNow' })).not.toBeInTheDocument();
  expect(within(conference).getByText(/conference2027\.daysToGo/)).toBeInTheDocument();
  expect(screen.queryByText(/thousands|10,000\+|50\+|100\+|25\+/i)).not.toBeInTheDocument();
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

    const detailsLink = await screen.findByRole('link', { name: 'conference2027.detailsShort' });
    expect(detailsLink).toHaveAttribute('href', '/2027');
  });

  test('conference details link opens /2027 with a single h1', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('link', { name: 'conference2027.detailsShort' }));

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
