import { getPageIntent } from './pageIntentConfig';

describe('page intent config', () => {
  it('provides EN/FR intent metadata for /dues-registration', () => {
    expect(getPageIntent('/dues-registration', 'en')).toMatchObject({
      nextStepPath: '/membership',
    });

    expect(getPageIntent('/dues-registration', 'fr')).toMatchObject({
      nextStepPath: '/membership',
    });
  });

  // The conference map is a section of /2027 now, so it shares the conference page's intent.
  it('provides EN/FR intent metadata for /2027', () => {
    expect(getPageIntent('/2027', 'en')).toMatchObject({
      nextStepPath: '/contact',
    });

    expect(getPageIntent('/2027', 'fr')).toMatchObject({
      nextStepPath: '/contact',
    });
  });
});
