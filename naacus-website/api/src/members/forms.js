'use strict';

// Cleans the membership and volunteer forms. The server keeps only the fields it knows, trims
// and shortens every text, and refuses an application missing a required answer.

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const text = (value, max = 120) => (typeof value === 'string' ? value.replace(CONTROL, '').replace(/[<>]/g, '').trim().slice(0, max) : '');
const line = (value, max = 120) => text(value, max).replace(/\s+/g, ' ');
const list = (value, maxItems = 20) => (Array.isArray(value) ? value.map((v) => line(v, 80)).filter(Boolean).slice(0, maxItems) : []);
const language = (value) => (value === 'fr' ? 'fr' : 'en');

function email(value) {
  if (typeof value !== 'string') return '';
  const e = value.trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : '';
}
const phone = (value) => {
  const p = line(value, 40);
  return (p.match(/\d/g) || []).length >= 7 ? p : '';
};
const day = (value) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : null);

/** True when the hidden "website" field was filled in: a robot. The answer pretends success. */
const isRobot = (body) => typeof body?.website === 'string' && body.website.trim() !== '';

const missingOf = (record, required) => required.filter((key) => {
  const v = record[key];
  return v === '' || v === null || v === undefined || (Array.isArray(v) && v.length === 0);
});

function cleanMembership(body = {}) {
  const typeKey = ['individual', 'group_small', 'group_large'].includes(body.membershipType) ? body.membershipType : '';
  const group = typeKey.startsWith('group');
  // The whole value must be a whole number: parseInt would read "2e2" (200) as 2.
  const rawCount = String(body.groupMemberCount ?? '').trim();
  const count = /^[0-9]{1,6}$/.test(rawCount) ? Number(rawCount) : NaN;
  const record = {
    typeKey,
    firstName: line(body.firstName, 60),
    lastName: line(body.lastName, 60),
    email: email(body.email),
    phone: phone(body.phone),
    dateOfBirth: day(body.dateOfBirth),
    street: line(body.street),
    city: line(body.city, 80),
    state: line(body.state, 40),
    zipCode: line(body.zipCode, 12),
    country: line(body.country, 60),
    groupName: group ? line(body.organization ?? body.groupName, 120) : '',
    groupMemberCount: group && Number.isFinite(count) && count > 0 && count < 100000 ? count : null,
    parishName: line(body.parishName),
    parishCity: line(body.parishCity, 80),
    parishState: line(body.parishState, 40),
    diocese: line(body.diocese),
    community: line(body.community),
    countryOfOrigin: line(body.countryOfOrigin, 60),
    yearsInUS: line(body.yearsInUS, 20),
    occupation: line(body.occupation),
    skills: text(body.skills, 2000),
    ministryInterests: list(body.ministryInterests).join('; '),
    emergencyName: line(body.emergencyName, 80),
    emergencyRelationship: line(body.emergencyRelationship, 40),
    emergencyPhone: line(body.emergencyPhone, 40),
    communicationPreferences: list(body.communicationPreferences).join('; '),
    hearAbout: line(body.hearAbout, 80),
    whyJoin: text(body.whyJoin, 2000),
    language: language(body.language),
  };
  const required = ['typeKey', 'firstName', 'lastName', 'email', 'phone', ...(group ? ['groupName', 'groupMemberCount'] : [])];
  // The group's size decides its fee: 2 to 100 members, or more than 100.
  const n = record.groupMemberCount;
  const sizeFits = !n || (typeKey === 'group_small' ? n >= 2 && n <= 100 : typeKey === 'group_large' ? n > 100 : true);
  return { record, missing: missingOf(record, required), wrongSize: !sizeFits };
}

function cleanVolunteer(body = {}) {
  const record = {
    firstName: line(body.firstName, 60),
    lastName: line(body.lastName, 60),
    email: email(body.email),
    phone: phone(body.phone),
    city: line(body.city, 80),
    state: line(body.state, 40),
    zipCode: line(body.zipCode, 12),
    parishName: line(body.parishName),
    languagesSpoken: line(body.languagesSpoken, 200),
    skills: text(body.skills, 2000),
    volunteerInterests: list(body.volunteerInterests).join('; '),
    preferredRole: line(body.preferredRole, 200),
    availability: list(body.availability, 7).join('; '),
    timePreference: line(body.timePreference, 40),
    hoursPerMonth: line(body.hoursPerMonth, 20),
    previousExperience: text(body.previousExperience, 2000),
    specialSkills: text(body.specialSkills, 2000),
    backgroundCheckConsent: body.backgroundCheckConsent === true,
    emergencyName: line(body.emergencyName, 80),
    emergencyRelationship: line(body.emergencyRelationship, 40),
    emergencyPhone: line(body.emergencyPhone, 40),
    whyVolunteer: text(body.whyVolunteer, 2000),
    language: language(body.language),
  };
  // The state comes from the diocese (outreach/core.js stateFor), set by the handler.
  // The parish sets the city and ZIP (ZIP checked by the handler: none outside the U.S.).
  const required = ['firstName', 'lastName', 'email', 'phone', 'parishName', 'city', 'volunteerInterests', 'availability',
    'timePreference', 'hoursPerMonth', 'emergencyName', 'emergencyRelationship', 'emergencyPhone', 'whyVolunteer'];
  return { record, missing: missingOf(record, required) };
}

module.exports = { cleanMembership, cleanVolunteer, isRobot, email };
