import { findMass, neighbours } from './worship2027';

const mass = { id: 1, sections: [{ key: 'introductory' }, { key: 'word' }, { key: 'concluding' }] };

test('finds a Mass by its route id', () => {
  expect(findMass([mass], '1')).toBe(mass);
  expect(findMass([mass], '2')).toBeNull();
  expect(findMass(null, '1')).toBeNull();
});

test('previous and next skip the sections the Mass has no part in', () => {
  expect(neighbours(mass, 'introductory')).toEqual({ previous: null, next: 'word' });
  expect(neighbours(mass, 'word')).toEqual({ previous: 'introductory', next: 'concluding' });
  expect(neighbours(mass, 'concluding')).toEqual({ previous: 'word', next: null });
  expect(neighbours(mass, 'eucharist')).toEqual({ previous: null, next: null });
});
