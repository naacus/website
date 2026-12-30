import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  makeStyles,
  shorthands,
  tokens,
  Text,
  Input,
  Dropdown,
  Option,
  Checkbox,
  Textarea,
} from '@fluentui/react-components';
import PageWrapper from '../components/PageWrapper';
import { applyToVolunteer } from '../services/membershipApi';
import { Button as KitButton } from '../components/ui';
import { useAnalytics } from '../hooks/useAnalytics';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';
import ParishPicker, { EMPTY_PLACE } from '../components/outreach/ParishPicker';
import {
  FormBand, StepHeader, StepNav, ChipGroup, MoreSection,
} from '../components/forms/StepForm';
import {
  NotifyPanel, ShareWithLeader, useOutreach, programStateFor, RegionIntro, RegionOpen, ParishSummary,
} from '../components/outreach/OutreachParts';
import { regionFor, stateFor } from '../services/outreach';

const useStyles = makeStyles({
  wrapper: {
    width: '100%',
  },
  container: {
    display: 'grid',
    gridTemplateColumns: '280px minmax(0, 1fr)',
    ...shorthands.gap('40px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('28px') },
  },
  side: {
    position: 'sticky',
    top: 'calc(var(--header-height) + 24px)',
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
    ...shorthands.borderRadius('22px'),
    ...shorthands.padding('28px', '22px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('18px'),
    '@media (max-width: 960px)': { position: 'static' },
  },
  sideKicker: { fontSize: '12px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--leaf-400)' },
  sideTitle: { fontFamily: 'var(--font-serif)', fontWeight: 600, ...shorthands.margin('0'), fontSize: '24px', lineHeight: 1.2, color: '#ffffff' },
  steps: { listStyleType: 'none', ...shorthands.margin('0'), ...shorthands.padding('0'), display: 'flex', flexDirection: 'column', ...shorthands.gap('16px') },
  step: { display: 'flex', ...shorthands.gap('12px'), alignItems: 'flex-start' },
  stepNum: { flexShrink: 0, width: '28px', height: '28px', ...shorthands.borderRadius('50%'), backgroundColor: 'var(--sun-300)', color: 'var(--blue-950)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '13px' },
  stepTitle: { display: 'block', fontSize: '15.5px', fontWeight: 700, color: 'var(--blue-950)' },
  stepText: { display: 'block', fontSize: '15px', lineHeight: 1.5, color: 'var(--ink-body)' },
  formShell: {
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.padding('8px', '36px', '36px'),
    boxShadow: '0 28px 56px -32px rgba(4,26,71,.3)',
    '@media (max-width: 768px)': { ...shorthands.padding('4px', '20px', '24px') },
  },
  header: {
    textAlign: 'center',
    ...shorthands.padding('40px', '0'),
  },
  title: {
    fontSize: '2rem',
    fontWeight: '600',
    color: '#0047B9',
    marginBottom: '16px',
    display: 'block',
    letterSpacing: '-0.02em',
    '@media (max-width: 768px)': {
      fontSize: '1.5rem',
    },
  },
  subtitle: {
    fontSize: '1.1rem',
    color: tokens.colorNeutralForeground2,
    lineHeight: '1.6',
    display: 'block',
  },
  formCard: {
    ...shorthands.padding('28px', '0'),
    borderBottom: '1px solid var(--line-warm)',
  },
  sectionTitle: {
    display: 'block',
    fontFamily: 'var(--font-serif)',
    fontSize: '22px',
    fontWeight: 600,
    color: 'var(--blue-950)',
    marginBottom: '20px',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('16px'),
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
    },
  },
  formField: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('8px'),
  },
  formFieldFull: {
    gridColumn: '1 / -1',
  },
  label: {
    fontSize: '0.95rem',
    fontWeight: '600',
    color: tokens.colorNeutralForeground1,
  },
  required: {
    color: '#d13438',
  },
  checkboxGroup: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    ...shorthands.gap('16px', '8px'),
    '@media (max-width: 1024px)': {
      gridTemplateColumns: 'repeat(2, 1fr)',
    },
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
    },
  },
  submitButton: {
    marginTop: '28px',
    minHeight: '52px',
    ...shorthands.padding('0', '32px'),
    ...shorthands.borderRadius('999px'),
    fontSize: '16px',
    fontWeight: '600',
    backgroundColor: 'var(--blue-700)',
    ':hover': { backgroundColor: 'var(--blue-950)' },
  },
  doneShell: {
    maxWidth: '720px',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('32px'),
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('24px'),
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('20px'),
    '@media (max-width: 640px)': { ...shorthands.padding('24px', '20px') },
  },
  doneBanner: {
    display: 'flex', alignItems: 'flex-start', ...shorthands.gap('14px'), ...shorthands.padding('16px', '18px'),
    ...shorthands.borderRadius('14px'), backgroundColor: 'var(--leaf-50)',
  },
  doneTick: {
    width: '30px', height: '30px', flexShrink: 0, ...shorthands.borderRadius('50%'), backgroundColor: 'var(--leaf-500)',
    color: '#ffffff', display: 'grid', placeItems: 'center', fontWeight: 700,
  },
  doneTitle: { ...shorthands.margin('0', '0', '4px'), fontFamily: 'var(--font-serif)', fontSize: '24px', fontWeight: 600, color: 'var(--blue-950)' },
  doneText: { ...shorthands.margin('0'), fontSize: '16px', lineHeight: 1.6, color: 'var(--ink-body)', overflowWrap: 'anywhere' },
  doneFacts: {
    display: 'grid', gridTemplateColumns: 'max-content 1fr', ...shorthands.gap('8px', '20px'), ...shorthands.margin('0'), fontSize: '16px',
    '@media (max-width: 480px)': { gridTemplateColumns: '1fr', rowGap: '2px' },
    '& dt': { color: 'var(--ink-muted)' },
    '& dd': { ...shorthands.margin('0', '0', '6px'), fontWeight: 700, color: 'var(--ink-strong)' },
  },
  successMessage: {
    ...shorthands.padding('24px'),
    backgroundColor: '#fef0e6',
    ...shorthands.borderRadius('8px'),
    textAlign: 'center',
    marginTop: '24px',
  },
  successTitle: {
    fontSize: '1.5rem',
    fontWeight: '600',
    color: '#0047B9',
    marginBottom: '12px',
    display: 'block',
  },
  successText: {
    fontSize: '1.05rem',
    color: tokens.colorNeutralForeground1,
    lineHeight: '1.6',
    display: 'block',
  },
});

const useOutreachStyles = makeStyles({
  consentRow: { marginBottom: '20px' },
  stepBody: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px') },
  fieldError: { fontSize: '14px', color: '#C4262E' },
  formError: {
    marginTop: '18px', ...shorthands.padding('14px', '16px'), backgroundColor: '#fde7e9', ...shorthands.borderRadius('10px'), color: '#a4262c',
  },
});

function VolunteerPage() {
  const { t, i18n } = useTranslation();
  const styles = { ...useStyles(), ...useOutreachStyles() };
  const { trackForm, trackVolunteerCTA } = useAnalytics();
  const [submitted, setSubmitted] = useState(null);
  const [honeypot, setHoneypot] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const outreach = useOutreach();
  const [step, setStep] = useState(0);
  const [chipErrors, setChipErrors] = useState({});
  const [place, setPlace] = useState(EMPTY_PLACE);
  const [placeError, setPlaceError] = useState(false);
  const [shareWithLeader, setShareWithLeader] = useState(false);
  const [closedRegion, setClosedRegion] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    city: '',
    state: '',
    zipCode: '',
    languagesSpoken: '',
    skills: '',
    volunteerInterests: [],
    availability: [],
    timePreference: '',
    hoursPerMonth: '1-5',
    previousExperience: '',
    preferredRole: '',
    backgroundCheckConsent: false,
    emergencyName: '',
    emergencyRelationship: '',
    emergencyPhone: '',
    specialSkills: '',
    whyVolunteer: '',
  });

  useEffect(() => {
    trackForm('VolunteerForm', 'form_start');
  }, [trackForm]);

  const volunteerInterestOptions = [
    { key: 'Event Planning & Coordination', label: t('volunteer.interestEventPlanning') },
    { key: 'Women\'s Programs', label: t('volunteer.interestWomens') },
    { key: 'Men\'s Programs', label: t('volunteer.interestMens') },
    { key: 'Youth Programs', label: t('volunteer.interestYouth') },
    { key: 'Young Adults Programs', label: t('volunteer.interestYoungAdults') },
    { key: 'Administrative Support', label: t('volunteer.interestAdmin') },
    { key: 'Communications & Social Media', label: t('volunteer.interestComms') },
    { key: 'Fundraising', label: t('volunteer.interestFundraising') },
    { key: 'Community Outreach', label: t('volunteer.interestOutreach') },
    { key: 'Translation Services', label: t('volunteer.interestTranslation') },
    { key: 'Technology & Website', label: t('volunteer.interestTech') },
    { key: 'Hospitality & Welcoming', label: t('volunteer.interestHospitality') },
    { key: 'Music & Liturgy', label: t('volunteer.interestMusic') },
    { key: 'Education & Tutoring', label: t('volunteer.interestEducation') },
    { key: 'Prayer & Spiritual Support', label: t('volunteer.interestPrayer') },
  ];

  const availabilityOptions = [
    { key: 'Monday', label: t('volunteer.monday') },
    { key: 'Tuesday', label: t('volunteer.tuesday') },
    { key: 'Wednesday', label: t('volunteer.wednesday') },
    { key: 'Thursday', label: t('volunteer.thursday') },
    { key: 'Friday', label: t('volunteer.friday') },
    { key: 'Saturday', label: t('volunteer.saturday') },
    { key: 'Sunday', label: t('volunteer.sunday') },
  ];

  // Dropdowns show the option's label, not the value saved in SharePoint.
  const timeLabels = {
    morning: t('volunteer.timeMorning'), afternoon: t('volunteer.timeAfternoon'), evening: t('volunteer.timeEvening'), flexible: t('volunteer.timeFlexible'),
  };
  const hoursLabels = {
    '1-5': t('volunteer.hours1to5'), '6-10': t('volunteer.hours6to10'), '11-20': t('volunteer.hours11to20'), '20+': t('volunteer.hours20plus'),
  };

  const relationshipOptions = [
    { key: 'Spouse', label: t('volunteer.relationshipOptions.spouse') },
    { key: 'Child', label: t('volunteer.relationshipOptions.child') },
    { key: 'Parent', label: t('volunteer.relationshipOptions.parent') },
    { key: 'Sibling', label: t('volunteer.relationshipOptions.sibling') },
    { key: 'Grandparent', label: t('volunteer.relationshipOptions.grandparent') },
    { key: 'Grandchild', label: t('volunteer.relationshipOptions.grandchild') },
    { key: 'Friend', label: t('volunteer.relationshipOptions.friend') },
    { key: 'Other', label: t('volunteer.relationshipOptions.other') },
  ];

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCheckboxChange = (field, option, checked) => {
    setFormData(prev => ({
      ...prev,
      [field]: checked
        ? [...prev[field], option]
        : prev[field].filter(item => item !== option),
    }));
  };

  // The parish sets the diocese, city and ZIP; the diocese sets the state and the region.
  const { diocese } = place;
  const state = stateFor(diocese, place.state);
  const region = diocese ? regionFor(diocese, state, outreach?.regions) : '';
  const placeReady = Boolean(place.parishName && diocese && (diocese.kind === 'outside' || state));
  const notOpen = closedRegion || (placeReady && programStateFor(outreach, 'volunteer', region) !== 'open' ? region || 'none' : '');
  // Found closed after step 1 (the switches loaded late, or changed): back to step 1, which offers
  // Notify me; the answers already typed are kept.
  useEffect(() => { if (notOpen && step > 0) setStep(0); }, [notOpen, step]);

  // Each step checks its own answers (the browser checks the required fields first).
  const handleSubmit = async (e) => {
    e.preventDefault();
    const outside = diocese?.kind === 'outside';
    if (step === 0) {
      if (!placeReady || !place.city.trim() || (!outside && !place.zip.trim())) {
        setPlaceError(true);
        document.getElementById('volunteer-place')?.scrollIntoView({ block: 'center' });
        return;
      }
      if (notOpen) return;
      setStep(1);
      return;
    }
    if (step === 1) { setStep(2); return; }
    if (step === 2) {
      const errors = {
        volunteerInterests: formData.volunteerInterests.length ? '' : t('forms.chooseOne'),
        availability: formData.availability.length ? '' : t('forms.chooseOne'),
        timePreference: formData.timePreference ? '' : t('forms.chooseOne'),
      };
      setChipErrors(errors);
      if (Object.values(errors).some(Boolean)) return;
      setStep(3);
      return;
    }
    if (!formData.emergencyRelationship) {
      setChipErrors({ emergencyRelationship: t('forms.chooseOne') });
      return;
    }
    // No personal details in analytics: only which interests were chosen.
    trackForm('VolunteerForm', 'form_submit', { interests: formData.volunteerInterests });
    trackVolunteerCTA('Volunteer Form Submitted', 'volunteer_form_submission');
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await applyToVolunteer({
        ...formData,
        diocese: diocese.name,
        state,
        parishName: place.parishName,
        city: place.city,
        zipCode: diocese.kind === 'outside' ? '' : place.zip,
        shareWithLeader,
        language: i18n.resolvedLanguage === 'fr' ? 'fr' : 'en',
        website: honeypot,
      });
      setSubmitted({ ...result, interests: formData.volunteerInterests });
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    } catch (err) {
      const messages = {
        missing_fields: t('volunteer.done.errors.missing'),
        invalid_diocese: t('outreach.picker.error'),
        choose_state: t('outreach.parish.error'),
        too_many_requests: t('membership.join.errors.busy'),
      };
      // Closed since the parish was checked: back to step 1, which offers Notify me.
      if (err.code === 'not_open') { setClosedRegion(err.region || 'none'); setStep(0); return; }
      setError(messages[err.code] || t('membership.join.errors.unavailable'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    const interestLabels = submitted.interests
      .map((key) => volunteerInterestOptions.find((option) => option.key === key)?.label || key)
      .join(', ');
    return (
      <PageWrapper>
        <div className={styles.doneShell} role="region" aria-labelledby="volunteer-done-title">
          <div className={styles.doneBanner} role="status">
            <span className={styles.doneTick} aria-hidden="true">✓</span>
            <div>
              <h1 id="volunteer-done-title" className={`kit-label kit-serif ${styles.doneTitle}`}>{t('volunteer.done.title', { name: submitted.firstName })}</h1>
              <div className={styles.doneText}>{t(submitted.emailed === false ? 'volunteer.done.textNoEmail' : 'volunteer.done.text', { email: submitted.email })}</div>
            </div>
          </div>
          <dl className={styles.doneFacts}>
            <dt>{t('volunteer.done.reference')}</dt><dd>{submitted.reference}</dd>
            {interestLabels && <><dt>{t('volunteer.done.interests')}</dt><dd>{interestLabels}</dd></>}
          </dl>
          <div><KitButton variant="secondary" href="/">{t('volunteer.returnHome')}</KitButton></div>
        </div>
      </PageWrapper>
    );
  }

  const R = <span className={styles.required}>{t('volunteer.required')}</span>;
  const stepTitles = [t('outreach.regionFirst.title'), t('forms.volunteer.step1'), t('forms.volunteer.step2'), t('forms.volunteer.step3')];
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';

  return (
    <PageWrapper>
      <FormBand
        photo={NAACUS_2025_PHOTOS.volunteers}
        eyebrow={t('header.nav.volunteer')}
        title={t('volunteer.title')}
        lede={t('volunteer.subtitle')}
        phoneLede={t('volunteer.revamp.step1Title')}
        intro={(
          <ol className={styles.steps}>
            {[1, 2, 3].map((n) => (
              <li key={n} className={styles.step}>
                <span className={styles.stepNum} aria-hidden="true">{n}</span>
                <span>
                  <b className={styles.stepTitle}>{t(`volunteer.revamp.step${n}Title`)}</b>
                  <span className={styles.stepText}>{t(`volunteer.revamp.step${n}Text`)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      >
        <form onSubmit={handleSubmit} aria-labelledby="volunteer-step-title" noValidate={false}>
          {/* Left empty by people; robots fill it in. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            <label htmlFor="volunteer-website">Website</label>
            <input id="volunteer-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>
          <StepHeader step={step} total={4} title={stepTitles[step]} id="volunteer-step-title" />

          {step === 0 && (
            <div className={styles.stepBody}>
              <RegionIntro program="volunteer" />
              <div id="volunteer-place">
                <ParishPicker
                  id="volunteer-parish"
                  value={place}
                  regions={outreach?.regions}
                  showError={placeError}
                  onChange={(next) => { setPlace(next); setPlaceError(false); setClosedRegion(''); }}
                />
              </div>
              {placeReady && !notOpen && <RegionOpen program="volunteer" region={region} />}
            </div>
          )}

          {step === 1 && (
            <div className={styles.formGrid}>
              <div className={styles.formFieldFull}><ParishSummary place={place} onChange={() => setStep(0)} /></div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="v-first">{t('volunteer.firstName')} {R}</label>
                <Input id="v-first" required autoComplete="given-name" value={formData.firstName} onChange={(e) => handleInputChange('firstName', e.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="v-last">{t('volunteer.lastName')} {R}</label>
                <Input id="v-last" required autoComplete="family-name" value={formData.lastName} onChange={(e) => handleInputChange('lastName', e.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="v-email">{t('volunteer.email')} {R}</label>
                <Input id="v-email" type="email" required autoComplete="email" value={formData.email} onChange={(e) => handleInputChange('email', e.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="v-phone">{t('volunteer.phone')} {R}</label>
                <Input id="v-phone" type="tel" required autoComplete="tel" value={formData.phone} onChange={(e) => handleInputChange('phone', e.target.value)} />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className={styles.stepBody}>
              <ChipGroup
                legend={t('volunteer.areasOfInterest')}
                required
                options={volunteerInterestOptions}
                selected={formData.volunteerInterests}
                onChange={(key, on) => { handleCheckboxChange('volunteerInterests', key, on); setChipErrors((x) => ({ ...x, volunteerInterests: '' })); }}
                error={chipErrors.volunteerInterests}
              />
              <ChipGroup
                legend={t('volunteer.daysAvailable')}
                required
                options={availabilityOptions}
                selected={formData.availability}
                onChange={(key, on) => { handleCheckboxChange('availability', key, on); setChipErrors((x) => ({ ...x, availability: '' })); }}
                error={chipErrors.availability}
              />
              <div className={styles.formGrid}>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-time">{t('volunteer.timePreference')} {R}</label>
                  <Dropdown
                    id="v-time"
                    value={timeLabels[formData.timePreference] || ''}
                    selectedOptions={formData.timePreference ? [formData.timePreference] : []}
                    onOptionSelect={(e, data) => { handleInputChange('timePreference', data.optionValue); setChipErrors((x) => ({ ...x, timePreference: '' })); }}
                    placeholder={t('volunteer.timePlaceholder')}
                  >
                    <Option value="morning">{t('volunteer.timeMorning')}</Option>
                    <Option value="afternoon">{t('volunteer.timeAfternoon')}</Option>
                    <Option value="evening">{t('volunteer.timeEvening')}</Option>
                    <Option value="flexible">{t('volunteer.timeFlexible')}</Option>
                  </Dropdown>
                  {chipErrors.timePreference && <span className={styles.fieldError} role="alert">{chipErrors.timePreference}</span>}
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-hours">{t('volunteer.hoursPerMonth')} {R}</label>
                  <Dropdown
                    id="v-hours"
                    value={hoursLabels[formData.hoursPerMonth] || ''}
                    selectedOptions={formData.hoursPerMonth ? [formData.hoursPerMonth] : []}
                    onOptionSelect={(e, data) => handleInputChange('hoursPerMonth', data.optionValue)}
                  >
                    <Option value="1-5">{t('volunteer.hours1to5')}</Option>
                    <Option value="6-10">{t('volunteer.hours6to10')}</Option>
                    <Option value="11-20">{t('volunteer.hours11to20')}</Option>
                    <Option value="20+">{t('volunteer.hours20plus')}</Option>
                  </Dropdown>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className={styles.stepBody}>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="v-why">{t('volunteer.whyVolunteer')} {R}</label>
                <Textarea id="v-why" required placeholder={t('volunteer.whyVolunteerPlaceholder')} value={formData.whyVolunteer} onChange={(e) => handleInputChange('whyVolunteer', e.target.value)} rows={3} />
              </div>
              <div className={styles.formGrid}>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-ename">{t('volunteer.emergencyContactName')} {R}</label>
                  <Input id="v-ename" required value={formData.emergencyName} onChange={(e) => handleInputChange('emergencyName', e.target.value)} />
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-rel">{t('volunteer.relationship')} {R}</label>
                  <Dropdown
                    id="v-rel"
                    value={relationshipOptions.find((option) => option.key === formData.emergencyRelationship)?.label || ''}
                    selectedOptions={formData.emergencyRelationship ? [formData.emergencyRelationship] : []}
                    onOptionSelect={(e, data) => { handleInputChange('emergencyRelationship', data.optionValue || ''); setChipErrors((x) => ({ ...x, emergencyRelationship: '' })); }}
                  >
                    {relationshipOptions.map((option) => <Option key={option.key} value={option.key}>{option.label}</Option>)}
                  </Dropdown>
                  {chipErrors.emergencyRelationship && <span className={styles.fieldError} role="alert">{chipErrors.emergencyRelationship}</span>}
                </div>
                <div className={`${styles.formField} ${styles.formFieldFull}`}>
                  <label className={styles.label} htmlFor="v-ephone">{t('volunteer.emergencyPhone')} {R}</label>
                  <Input id="v-ephone" type="tel" required value={formData.emergencyPhone} onChange={(e) => handleInputChange('emergencyPhone', e.target.value)} />
                </div>
              </div>
              <Checkbox
                label={t('volunteer.backgroundCheckConsent')}
                checked={formData.backgroundCheckConsent}
                onChange={(e, data) => handleInputChange('backgroundCheckConsent', data.checked)}
              />
              <MoreSection label={t('forms.volunteer.more')}>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-lang">{t('volunteer.languagesSpoken')}</label>
                  <Input id="v-lang" placeholder={t('volunteer.languagesPlaceholder')} value={formData.languagesSpoken} onChange={(e) => handleInputChange('languagesSpoken', e.target.value)} />
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-skills">{t('volunteer.professionalSkills')}</label>
                  <Textarea id="v-skills" placeholder={t('volunteer.professionalSkillsPlaceholder')} value={formData.skills} onChange={(e) => handleInputChange('skills', e.target.value)} rows={2} />
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-exp">{t('volunteer.previousExperience')}</label>
                  <Textarea id="v-exp" placeholder={t('volunteer.previousExperiencePlaceholder')} value={formData.previousExperience} onChange={(e) => handleInputChange('previousExperience', e.target.value)} rows={2} />
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-special">{t('volunteer.specialSkills')}</label>
                  <Textarea id="v-special" placeholder={t('volunteer.specialSkillsPlaceholder')} value={formData.specialSkills} onChange={(e) => handleInputChange('specialSkills', e.target.value)} rows={2} />
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="v-role">{t('volunteer.preferredRole')}</label>
                  <Textarea id="v-role" placeholder={t('volunteer.preferredRolePlaceholder')} value={formData.preferredRole} onChange={(e) => handleInputChange('preferredRole', e.target.value)} rows={2} />
                </div>
              </MoreSection>
              {!notOpen && <ShareWithLeader checked={shareWithLeader} onChange={setShareWithLeader} />}
            </div>
          )}

          {notOpen && step === 0 ? (
            // Not open where the parish is: only Notify me; changing the parish is in the picker above.
            <div className={styles.stepBody} style={{ marginTop: '18px' }}>
              <NotifyPanel
                program="volunteer"
                region={notOpen === 'none' ? '' : notOpen}
                diocese={diocese?.name}
                state={state}
                email={formData.email}
                language={lang}
                focusOnShow={Boolean(closedRegion)}
              />
            </div>
          ) : (
            <StepNav step={step} onBack={() => setStep((n) => Math.max(0, n - 1))}>
              <KitButton type="submit" variant="primary" disabled={isSubmitting}>
                {step < 3 && t('forms.continue')}
                {step === 3 && (isSubmitting ? t('volunteer.submitting') : t('volunteer.submitButton'))}
              </KitButton>
            </StepNav>
          )}

          {error && (
            <div role="alert" className={styles.formError}>
              <Text style={{ fontWeight: '600' }}>{t('volunteer.errorLabel')}</Text> <Text>{error}</Text>
            </div>
          )}
        </form>
      </FormBand>
    </PageWrapper>
  );
}

export default VolunteerPage;
