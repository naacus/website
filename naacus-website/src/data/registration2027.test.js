import {
  canAddItem, daysUntil, emptyDraft, loadDraft, TERMS_TEXT, itemQuantity, MAX_ITEM_QUANTITY, orderLines, reconcileDraft, setItemLine, stepOfField, toPayload, validateStep,
} from './registration2027';

const catalog = {
  passes: ['full', 'day'],
  dayPassDays: ['2027-07-30', '2027-07-31'],
  types: [
    { id: 'adult', prices: { full: 18000, day: 7000 } },
    { id: 'youth', prices: { full: 9000, day: null } },
  ],
  items: [
    // The committee no longer offers 3XL; item 9 was withdrawn.
    { id: 1, priceCents: 2000, options: [{ value: 'M' }, { value: 'L' }] },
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

test('the terms are accepted on the review, just before paying', () => {
  const draft = emptyDraft();
  expect(validateStep(4, draft, catalog).termsAccepted).toBeUndefined();
  expect(validateStep(5, draft, catalog).termsAccepted).toBe('required');
  expect(validateStep(5, { ...draft, termsAccepted: true }, catalog).termsAccepted).toBeUndefined();
  expect(stepOfField('termsAccepted')).toBe(5);
});

test('the form no longer asks or sends a photo answer', () => {
  const draft = emptyDraft();
  expect(draft).not.toHaveProperty('photoConsent');
  expect(Object.keys(validateStep(4, draft, catalog))).not.toContain('photoConsent');
  expect(toPayload({ ...draft, photoConsent: 'yes' }, catalog)).not.toHaveProperty('photoConsent');
});

test('a draft saved before the photo notice asks for the terms again', () => {
  const old = { ...emptyDraft(), termsAccepted: true, photoConsent: 'no' };
  delete old.termsText;
  window.sessionStorage.setItem('naacus27-registration-draft', JSON.stringify(old));
  const draft = loadDraft('en');
  expect(draft.termsAccepted).toBe(false);
  expect(draft.termsText).toBe(TERMS_TEXT);
  expect(draft).not.toHaveProperty('photoConsent');
  window.sessionStorage.setItem('naacus27-registration-draft', JSON.stringify({ ...draft, termsAccepted: true }));
  expect(loadDraft('en').termsAccepted).toBe(true);
  window.sessionStorage.clear();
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

test('pre-ordered items: no stock or per-order limit, lines keep their order, removing at 0', () => {
  const shop = { items: [{ id: 1, priceCents: 2000, options: [{ value: 'M' }, { value: 'L' }] }, { id: 2, priceCents: 1200, options: [] }] };
  let items = setItemLine([], 1, 'M', 2);
  items = setItemLine(items, 2, '', 1);
  items = setItemLine(items, 1, 'M', 3);
  expect(items).toEqual([{ id: 1, option: 'M', quantity: 3 }, { id: 2, option: '', quantity: 1 }]);
  expect(setItemLine(items, 1, 'M', 0)).toEqual([{ id: 2, option: '', quantity: 1 }]);
  const big = { items: [{ id: 1, option: 'M', quantity: 40 }] };
  expect(canAddItem(shop, big, 1, 'L')).toBe(true);
  expect(canAddItem(shop, big, 1, 'XL')).toBe(false);
  expect(canAddItem(shop, { items: [{ id: 1, option: 'M', quantity: MAX_ITEM_QUANTITY }] }, 1, 'L')).toBe(false);
  expect(itemQuantity(big, 1, 'M')).toBe(40);
});

test('days until a date, counted in Philadelphia', () => {
  // 11 pm in Philadelphia on June 25 (already June 26 in UTC).
  const now = new Date('2027-06-26T03:00:00Z');
  expect(daysUntil('2027-06-30', now)).toBe(5);
  expect(daysUntil('2027-06-25', now)).toBe(0);
});

test('a choose-one slot ends with its latest session, after midnight included', () => {
  const { slotsFor } = require('./registration2027');
  const session = (id, end) => ({ id, day: '2027-07-31', start: '20:00', end, signUp: true, openTo: ['everyone'], title: { en: `S${id}` } });
  const catalog = { sessions: [session(1, '23:00'), session(2, '00:00')] };
  const [slot] = slotsFor(catalog, { type: 'adult' }, { pass: 'full', attendees: [] });
  expect(slot.end).toBe('00:00');
});
