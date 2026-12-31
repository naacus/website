'use strict';

// The worship aid's list on the NAACUS 2027 site, next to Sessions. The liturgy team fills it in:
// one row per part of a Mass (a reading, the psalm, a hymn...). The website shows the Published
// rows of each Mass at /2027/worship. The server finds the list by its name, so no app setting
// is needed (scripts/provision-sharepoint.js --worship).

const SECTIONS = ['Introductory Rites', 'Liturgy of the Word', 'Liturgy of the Eucharist', 'Concluding Rites'];
const KINDS = ['Reading', 'Psalm', 'Acclamation', 'Hymn', 'Prayer', 'Other'];

const WORSHIP_LISTS = [
  {
    key: 'worshipAids',
    displayName: 'Worship aids',
    description: 'Filled in by the liturgy team. One row per part of a Mass, shown on naacus.org/2027/worship. Only Published rows are shown, by Section then Sort order. Part needs both languages; Text both or neither. Hymn words only once the licence is confirmed.',
    title: 'Part (English)',
    editedBy: 'liturgy team',
    columns: [
      { name: 'PartFr', displayName: 'Part (French)', type: 'text', required: true, description: 'For example Première lecture.' },
      // The Mass, from the Sessions list.
      { name: 'Mass', type: 'lookup', list: 'Sessions', required: true, description: 'The Mass, from the Sessions list.' },
      { name: 'Section', type: 'choice', choices: SECTIONS, required: true, default: 'Liturgy of the Word' },
      { name: 'Kind', type: 'choice', choices: KINDS, required: true, default: 'Reading' },
      { name: 'SortOrder', displayName: 'Sort order', type: 'number', description: 'Order within the section: 1, 2, 3…' },
      { name: 'ReferenceEn', displayName: 'Reference (English)', type: 'text', description: 'For a reading: Isaiah 55:1–3. For a hymn: its title.' },
      { name: 'ReferenceFr', displayName: 'Reference (French)', type: 'text', description: 'Optional: empty = same as English.' },
      { name: 'TextEn', displayName: 'Text (English)', type: 'note', description: 'The psalm response, an acclamation or a prayer. Hymn words only once the licence is confirmed.' },
      { name: 'TextFr', displayName: 'Text (French)', type: 'note', description: 'The same in French. Both languages or neither.' },
      { name: 'Hymnal', displayName: 'Hymnal page', type: 'text', description: 'For a hymn: the page or number in the printed hymnal, shown on the screen too.' },
      { name: 'People', type: 'text', description: 'Who reads or sings: Name (parish) · Name (parish).' },
      { name: 'Status', type: 'choice', choices: ['Draft', 'Published'], default: 'Draft' },
    ],
  },
];

module.exports = { WORSHIP_LISTS, SECTIONS, KINDS };
