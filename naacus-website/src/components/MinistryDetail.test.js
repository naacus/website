import { parseMinistryDescription } from './MinistryDetail';

describe('parseMinistryDescription', () => {
  const mission = 'Promote pastoral care.';
  const text = `Intro paragraph line one
continues here.

Mission and Purpose:
Promote pastoral care.

Core Values - Spiritual and Cultural:
- Pro-life advocacy
- Marriage enrichment

Goals and Objectives:
- Build community`;

  test('splits paragraphs and titled lists, dropping the duplicated mission', () => {
    const { paragraphs, lists } = parseMinistryDescription(text, mission);
    expect(paragraphs).toEqual(['Intro paragraph line one continues here.']);
    expect(lists).toEqual([
      { title: 'Core Values - Spiritual and Cultural', items: ['Pro-life advocacy', 'Marriage enrichment'] },
      { title: 'Goals and Objectives', items: ['Build community'] },
    ]);
  });

  test('handles plain descriptions without lists', () => {
    expect(parseMinistryDescription('Just text.', mission)).toEqual({ paragraphs: ['Just text.'], lists: [] });
  });
});
