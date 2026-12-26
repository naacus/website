import { emptyDraft, orderLines, reconcileDraft, validateStep } from './registration2027';

const catalog = {
  passes: ['full', 'day'],
  dayPassDays: ['2027-07-30', '2027-07-31'],
  types: [
    { id: 'adult', prices: { full: 18000, day: 7000 } },
    { id: 'youth', prices: { full: 9000, day: null } },
  ],
  items: [
    { id: 1, priceCents: 2000, options: [{ value: 'M', soldOut: false }, { value: '3XL', soldOut: true }], soldOut: false },
  ],
  sessions: [],
};

test('a day pass total counts every day chosen', () => {
  const draft = { ...emptyDraft(), pass: 'day', days: ['2027-07-30', '2027-07-31'], tickets: { adult: 2 } };
  const { lines, total } = orderLines(catalog, draft);
  expect(lines[0].unit).toBe(14000);
  expect(total).toBe(28000);
});

test('phone numbers need seven digits', () => {
  const draft = { ...emptyDraft(), payer: { ...emptyDraft().payer, phone: '-------' } };
  expect(validateStep(4, draft, catalog)['payer.phone']).toBe('invalid');
});

test('a saved draft loses choices that are no longer offered', () => {
  const draft = {
    ...emptyDraft(),
    pass: 'day',
    days: ['2027-07-30', '2027-08-01'],
    tickets: { adult: 1, youth: 1 },
    attendees: [{ type: 'adult', firstName: 'A' }, { type: 'youth', firstName: 'B' }],
    items: [{ id: 1, option: 'M', quantity: 1 }, { id: 1, option: '3XL', quantity: 1 }, { id: 9, option: '', quantity: 1 }],
  };
  const { draft: next, removed } = reconcileDraft(draft, catalog);
  expect(removed).toBe(true);
  expect(next.days).toEqual(['2027-07-30']);
  expect(next.tickets.youth).toBe(0);
  expect(next.attendees.map((a) => a.type)).toEqual(['adult']);
  expect(next.items).toEqual([{ id: 1, option: 'M', quantity: 1 }]);
  expect(reconcileDraft(next, catalog).removed).toBe(false);
});
