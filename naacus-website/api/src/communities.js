'use strict';

// Ethnic community, asked (optionally) for each attendee. One entry per African country, named
// by its people in English: this is what the committee sees in SharePoint. The site's text files
// hold the names shown on the form (EN/FR). Keep the codes in step with src/data/communities2027.js.
const COMMUNITY_NAMES = {
  DZ: "Algerian",
  AO: "Angolan",
  BJ: "Beninese",
  BW: "Botswanan",
  BF: "Burkinabè",
  BI: "Burundian",
  CV: "Cape Verdean",
  CM: "Cameroonian",
  CF: "Central African",
  TD: "Chadian",
  KM: "Comorian",
  CD: "Congolese (DR Congo)",
  CG: "Congolese (Republic of the Congo)",
  CI: "Ivorian",
  DJ: "Djiboutian",
  EG: "Egyptian",
  GQ: "Equatorial Guinean",
  ER: "Eritrean",
  SZ: "Swazi (Eswatini)",
  ET: "Ethiopian",
  GA: "Gabonese",
  GM: "Gambian",
  GH: "Ghanaian",
  GN: "Guinean",
  GW: "Bissau-Guinean",
  KE: "Kenyan",
  LS: "Basotho (Lesotho)",
  LR: "Liberian",
  LY: "Libyan",
  MG: "Malagasy",
  MW: "Malawian",
  ML: "Malian",
  MR: "Mauritanian",
  MU: "Mauritian",
  MA: "Moroccan",
  MZ: "Mozambican",
  NA: "Namibian",
  NE: "Nigerien",
  NG: "Nigerian",
  RW: "Rwandan",
  ST: "São Toméan",
  SN: "Senegalese",
  SC: "Seychellois",
  SL: "Sierra Leonean",
  SO: "Somali",
  ZA: "South African",
  SS: "South Sudanese",
  SD: "Sudanese",
  TZ: "Tanzanian",
  TG: "Togolese",
  TN: "Tunisian",
  UG: "Ugandan",
  ZM: "Zambian",
  ZW: "Zimbabwean",
};

const COMMUNITY_CODES = Object.keys(COMMUNITY_NAMES);
// Answers that are not a country: "Other" comes with the attendee's own words.
const OTHER = 'other';
const PREFER_NOT = 'prefer_not';
const COMMUNITY_CHOICES = [...COMMUNITY_CODES, OTHER, PREFER_NOT];

/** The text stored in SharePoint for an answer: '' when not answered. */
function communityText(code, other) {
  if (code === PREFER_NOT) return 'Prefer not to say';
  if (code === OTHER) return other ? `Other: ${other}` : 'Other';
  return COMMUNITY_NAMES[code] || '';
}

module.exports = { COMMUNITY_CODES, COMMUNITY_CHOICES, OTHER, PREFER_NOT, communityText };
