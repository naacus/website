import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  makeStyles,
  shorthands,
  tokens,
  Text,
  Input,
  Combobox,
  Dropdown,
  Option,
  Textarea,
  Spinner,
} from '@fluentui/react-components';
import PageWrapper from '../components/PageWrapper';
import MembershipCanDo from '../components/membership/MembershipCanDo';
import MembershipPlans from '../components/membership/MembershipPlans';
import MembershipTypeChoice from '../components/membership/MembershipTypeChoice';
import ParishPicker, { EMPTY_PLACE } from '../components/outreach/ParishPicker';
import {
  FormBand, StepHeader, StepNav, ChipGroup, MoreSection,
} from '../components/forms/StepForm';
import { Button as KitButton } from '../components/ui';
import {
  NotifyPanel, ShareWithLeader, useOutreach, programStateFor, RegionIntro, RegionOpen, ParishSummary,
} from '../components/outreach/OutreachParts';
import { regionFor, stateFor } from '../services/outreach';
import { fetchMembershipFees, formatMoney, joinMembership } from '../services/membershipApi';
import { isPrerender } from '../utils/motion';
import { useAnalytics } from '../hooks/useAnalytics';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';
import { fetchCountries, formatCountriesForDropdown } from '../services/countryService';

const useStyles = makeStyles({
  wrapper: {
    width: '100%',
  },
  container: {
    maxWidth: '1040px',
    ...shorthands.margin('0', 'auto'),
  },
  header: {
    textAlign: 'center',
    ...shorthands.padding('40px', '0'),
  },
  title: {
    fontSize: '2rem',
    fontWeight: '600',
    color: tokens.colorBrandBackground,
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
    ...shorthands.padding('40px'),
    marginBottom: '30px',
    '@media (max-width: 768px)': {
      ...shorthands.padding('24px'),
    },
  },
  sectionTitle: {
    fontSize: '1.4rem',
    fontWeight: '600',
    color: tokens.colorBrandBackground,
    marginBottom: '24px',
    display: 'block',
    paddingBottom: '12px',
    borderBottom: `2px solid ${tokens.colorBrandBackground}`,
    '@media (max-width: 768px)': {
      fontSize: '1.2rem',
    },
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
    ...shorthands.gap('12px'),
    ...shorthands.padding('12px'),
    backgroundColor: tokens.colorNeutralBackground2,
    ...shorthands.borderRadius('8px'),
    '@media (max-width: 1024px)': {
      gridTemplateColumns: 'repeat(2, 1fr)',
    },
    '@media (max-width: 640px)': {
      gridTemplateColumns: '1fr',
    },
  },
  submitButton: {
    marginTop: '32px',
    marginBottom: '30px',
    width: '100%',
    height: '56px',
    fontSize: '1.15rem',
    fontWeight: '600',
  },
  successMessage: {
    ...shorthands.padding('24px'),
    backgroundColor: '#dff6dd',
    ...shorthands.borderRadius('8px'),
    textAlign: 'center',
    marginTop: '24px',
  },
  successTitle: {
    fontSize: '1.5rem',
    fontWeight: '600',
    color: '#107c10',
    marginBottom: '12px',
    display: 'block',
  },
  successText: {
    fontSize: '1.05rem',
    color: tokens.colorNeutralForeground1,
    lineHeight: '1.6',
    display: 'block',
  },
  notice: {
    ...shorthands.padding('14px', '18px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: 'var(--sun-50)',
    ...shorthands.border('1px', 'solid', '#F1DFA5'),
    color: 'var(--ink-strong)',
    fontSize: '15px',
    lineHeight: 1.55,
    marginBottom: '20px',
  },
  testNotice: {
    marginTop: '16px',
    ...shorthands.padding('12px', '16px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: '#fef9d7',
    ...shorthands.border('1.5px', 'solid', '#f2d33b'),
    fontSize: '14px',
    lineHeight: 1.55,
    color: 'var(--ink-strong)',
  },
  stepBody: { display: 'flex', flexDirection: 'column', ...shorthands.gap('20px') },
  formError: {
    marginTop: '18px', ...shorthands.padding('14px', '16px'), backgroundColor: '#fde7e9', ...shorthands.borderRadius('10px'), color: '#a4262c',
  },
  introList: {
    listStyleType: 'none', ...shorthands.padding('0'), ...shorthands.margin('0', '0', '18px'), display: 'flex', flexDirection: 'column', ...shorthands.gap('10px'),
    fontSize: '16px', lineHeight: 1.5, color: 'var(--ink-body)',
    '& li': { position: 'relative', paddingLeft: '30px' },
    '& li::before': {
      content: '"✓"', position: 'absolute', left: 0, top: '1px', width: '20px', height: '20px', ...shorthands.borderRadius('50%'),
      backgroundColor: 'var(--leaf-50, #EEF6E2)', color: 'var(--leaf-700, #4E7A12)', fontSize: '12px', fontWeight: 700, display: 'grid', placeItems: 'center',
    },
  },
  introNote: { fontSize: '15px', color: 'var(--ink-muted)', ...shorthands.margin('0'), '& a': { fontWeight: 600 } },
  payNote: { display: 'block', textAlign: 'center', marginTop: '10px', fontSize: '13px', color: 'var(--ink-muted)' },
  formGridWithTopMargin: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    ...shorthands.gap('20px'),
    marginBottom: '24px',
    marginTop: '20px',
    '@media (max-width: 768px)': {
      gridTemplateColumns: '1fr',
    },
  },
});

// The form is kept while the person is at Stripe, so "Back" or a cancelled payment keeps their answers.
const DRAFT_KEY = 'naacus-membership-draft';

function MembershipPage() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { trackPageViewEvent } = useAnalytics();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const outreach = useOutreach();
  const [place, setPlace] = useState(EMPTY_PLACE);
  const [placeError, setPlaceError] = useState(false);
  const [shareWithLeader, setShareWithLeader] = useState(false);
  const [closedRegion, setClosedRegion] = useState('');
  const [fees, setFees] = useState(null);
  const [feesFailed, setFeesFailed] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [step, setStep] = useState(0);

  useEffect(() => {
    trackPageViewEvent('MembershipPage');
  }, [trackPageViewEvent]);


  const [formData, setFormData] = useState({
    // Essential fields only
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    membershipType: 'individual',
    organization: '', // For group memberships
    groupMemberCount: '', // For group memberships
    // Optional fields moved to profile completion later
    dateOfBirth: '',
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'United States',
    parishName: '',
    diocese: '',
    community: '',
    parishCity: '',
    parishState: '',
    countryOfOrigin: '',
    languagesSpoken: [],
    yearsInUS: '',
    occupation: '',
    skills: '',
    ministryInterests: [],
    emergencyName: '',
    emergencyRelationship: '',
    emergencyPhone: '',
    communicationPreferences: [],
    hearAbout: '',
    whyJoin: '',
  });

  const [countryOptions, setCountryOptions] = useState([]);
  const [loadingCountries, setLoadingCountries] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');

  useEffect(() => {
    // The pre-rendered page has no API: it keeps the spinner, and the browser loads the fees.
    if (isPrerender()) return undefined;
    let live = true;
    fetchMembershipFees()
      .then((data) => {
        if (!live) return;
        setFees(data);
        // Keep the chosen type if the committee still offers it, else the first one offered.
        setFormData((prev) => (data.types.some((type) => type.key === prev.membershipType)
          ? prev
          : { ...prev, membershipType: data.types[0]?.key || '' }));
      })
      .catch(() => { if (live) setFeesFailed(true); });
    return () => { live = false; };
  }, []);

  // Back from Stripe without paying (its cancel link, or the browser's Back): bring back the answers.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('cancelled')) setCancelled(true);
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        setFormData((prev) => ({ ...prev, ...saved }));
        // Step 1 (the parish) is answered again; the rest comes back as typed.
      }
    } catch {
      // A damaged or blocked draft is ignored.
    }
    // A page the browser shows again from its cache keeps its state: let the button work again.
    const onShow = (event) => { if (event.persisted) setIsSubmitting(false); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // Filter countries based on search input
  const filteredCountries = countrySearch
    ? countryOptions.filter(option =>
        option.text.toLowerCase().includes(countrySearch.toLowerCase())
      )
    : countryOptions;

  // Fetch countries on component mount
  useEffect(() => {
    const loadCountries = async () => {
      setLoadingCountries(true);
      try {
        const allCountries = await fetchCountries();
        const safeCountries = Array.isArray(allCountries) ? allCountries : [];
        const options = formatCountriesForDropdown(safeCountries);
        setCountryOptions(options);
      } catch (error) {
        console.error('Failed to load countries:', error);
        setCountryOptions([]);
      } finally {
        setLoadingCountries(false);
      }
    };

    loadCountries();
  }, []);


  const ministryOptions = [
    { key: 'Youth Ministry', label: t('membership.ministryYouth') },
    { key: 'Music & Liturgy', label: t('membership.ministryMusic') },
    { key: 'Social Justice', label: t('membership.ministrySocialJustice') },
    { key: 'Community Outreach', label: t('membership.ministryCommunityOutreach') },
    { key: 'Education & Catechesis', label: t('membership.ministryEducation') },
    { key: 'Marriage & Family Life', label: t('membership.ministryMarriage') },
    { key: 'Cultural Events', label: t('membership.ministryCultural') },
    { key: 'Leadership & Governance', label: t('membership.ministryLeadership') },
  ];

  const communicationOptions = [
    { key: 'Email', label: t('membership.commEmail') },
    { key: 'Phone', label: t('membership.commPhone') },
    { key: 'Text Message', label: t('membership.commText') },
    { key: 'Mail', label: t('membership.commMail') },
  ];

  const hearAboutOptions = [
    { key: 'Friend or Family Member', label: t('membership.hearAboutOptions.friend') },
    { key: 'Website', label: t('membership.hearAboutOptions.website') },
    { key: 'Social Media', label: t('membership.hearAboutOptions.socialMedia') },
    { key: 'NAACUS Event', label: t('membership.hearAboutOptions.event') },
    { key: 'Church or Parish', label: t('membership.hearAboutOptions.church') },
    { key: 'News Media or Publication', label: t('membership.hearAboutOptions.media') },
    { key: 'Conference or Seminar', label: t('membership.hearAboutOptions.conference') },
    { key: 'Other', label: t('membership.hearAboutOptions.other') },
  ];

  const relationshipOptions = [
    { key: 'Spouse', label: t('membership.relationshipOptions.spouse') },
    { key: 'Child', label: t('membership.relationshipOptions.child') },
    { key: 'Parent', label: t('membership.relationshipOptions.parent') },
    { key: 'Sibling', label: t('membership.relationshipOptions.sibling') },
    { key: 'Grandparent', label: t('membership.relationshipOptions.grandparent') },
    { key: 'Grandchild', label: t('membership.relationshipOptions.grandchild') },
    { key: 'Friend', label: t('membership.relationshipOptions.friend') },
    { key: 'Other', label: t('membership.relationshipOptions.other') },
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

  // The parish sets the diocese (so the state and region); the server checks it all again.
  const { diocese } = place;
  const parishState = stateFor(diocese, place.state);
  const region = diocese ? regionFor(diocese, parishState, outreach?.regions) : '';
  const placeReady = Boolean(place.parishName && diocese && (diocese.kind === 'outside' || parishState));
  const notOpen = closedRegion || (placeReady && programStateFor(outreach, 'membership', region) !== 'open' ? region || 'none' : '');
  // Found closed after step 1 (the switches loaded late, or changed): back to step 1, which offers
  // Notify me; the answers already typed are kept.
  useEffect(() => { if (notOpen && step > 0) setStep(0); }, [notOpen, step]);

  const chosenType = fees?.types.find((type) => type.key === formData.membershipType) || null;
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';

  const chooseType = (key) => {
    setFormData((prev) => ({ ...prev, membershipType: key }));
    // Straight to "Choose your membership" once the parish is known and open; else the parish first.
    setStep(placeReady && !notOpen ? 1 : 0);
    document.getElementById('membership-form')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // Each step checks its own answers (the browser checks the required fields first).
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!placeReady || !place.city.trim()) {
      setStep(0);
      setPlaceError(true);
      document.getElementById('membership-place')?.scrollIntoView({ block: 'center' });
      return;
    }
    if (step === 0) { if (!notOpen) setStep(1); return; }
    if (!chosenType) return;
    if (step === 1) { setStep(2); return; }
    if (step === 2) { setStep(3); return; }
    setIsSubmitting(true);
    setError(null);
    try {
      // Kept for the round trip to Stripe, without what the parish lookup filled in (picked again).
      // Best effort: blocked or full storage never stops the application.
      const {
        parishName: _n, parishCity: _c, parishState: _s, diocese: _d, ...draft // eslint-disable-line no-unused-vars
      } = formData;
      try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* not kept */ }
      const { checkoutUrl } = await joinMembership({
        ...formData,
        parishName: place.parishName,
        parishCity: place.city,
        parishState,
        diocese: diocese.name,
        shareWithLeader,
        language: lang,
        website: honeypot,
      });
      window.location.assign(checkoutUrl);
    } catch (err) {
      const messages = {
        missing_fields: t('membership.join.errors.missing'),
        type_unavailable: t('membership.join.errors.type'),
        group_size: t('membership.join.errors.groupSize'),
        too_many_requests: t('membership.join.errors.busy'),
        invalid_diocese: t('outreach.picker.error'),
        choose_state: t('outreach.parish.error'),
      };
      setIsSubmitting(false);
      // Closed since the parish was checked: back to step 1, which offers Notify me.
      if (err.code === 'not_open') { setClosedRegion(err.region || 'none'); setStep(0); return; }
      setError(messages[err.code] || t('membership.join.errors.unavailable'));
    }
  };

  const R = <span className={styles.required}>{t('membership.required')}</span>;
  const stepTitles = [t('outreach.regionFirst.title'), t('forms.membership.step1'), t('forms.membership.step2'), t('forms.membership.step3')];
  const isGroup = formData.membershipType === 'group_small' || formData.membershipType === 'group_large';

  return (
    <PageWrapper>
      <FormBand
        photo={NAACUS_2025_PHOTOS.friendsDress}
        eyebrow={t('header.nav.membership')}
        title={t('membership.heroTitle')}
        lede={t('membership.startNote')}
        intro={(
          <>
            <ul className={styles.introList}>
              {['faith', 'connect', 'events'].map((key) => <li key={key}>{t(`membership.can.${key}`)}</li>)}
            </ul>
            <p className={styles.introNote}>
              {t('membership.plans.already')} <a href="/dues-registration">{t('membership.plans.payDues')}</a>
            </p>
          </>
        )}
      >
        <form id="membership-form" onSubmit={handleSubmit} aria-labelledby="membership-step-title" style={{ scrollMarginTop: '96px' }}>
          {cancelled && (
            <div role="status" className={styles.notice}>{t('membership.join.cancelled')}</div>
          )}
          {/* Left empty by people; robots fill it in. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            <label htmlFor="membership-website">Website</label>
            <input id="membership-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>
          <StepHeader step={step} total={4} title={stepTitles[step]} id="membership-step-title" />

          {step === 0 && (
            <div className={styles.stepBody}>
              <RegionIntro program="membership" />
              <div id="membership-place">
                <ParishPicker
                  id="membership-parish"
                  value={place}
                  regions={outreach?.regions}
                  showError={placeError}
                  onChange={(next) => { setPlace(next); setPlaceError(false); setClosedRegion(''); }}
                />
              </div>
              {placeReady && !notOpen && <RegionOpen program="membership" region={region} />}
            </div>
          )}

          {step === 1 && (
            <div className={styles.stepBody}>
              {fees && <MembershipTypeChoice compact show="choice" fees={fees} value={formData.membershipType} onChange={(key) => handleInputChange('membershipType', key)} />}
              {!fees && !feesFailed && <Spinner size="small" label={t('membership.join.loading')} />}
              {feesFailed && <div role="alert" className={styles.notice}>{t('membership.join.errors.unavailable')}</div>}
              {isGroup && (
                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-org">{t('membership.organizationName')} {R}</label>
                    <Input id="m-org" required value={formData.organization} onChange={(e) => handleInputChange('organization', e.target.value)} placeholder={t('membership.organizationPlaceholder')} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-count">{t('membership.memberCount')} {R}</label>
                    <Input id="m-count" type="number" required min="2" value={formData.groupMemberCount} onChange={(e) => handleInputChange('groupMemberCount', e.target.value)} />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className={styles.formGrid}>
              <div className={styles.formFieldFull}><ParishSummary place={place} onChange={() => setStep(0)} /></div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="m-first">{t('membership.firstName')} {R}</label>
                <Input id="m-first" required autoComplete="given-name" value={formData.firstName} onChange={(e) => handleInputChange('firstName', e.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="m-last">{t('membership.lastName')} {R}</label>
                <Input id="m-last" required autoComplete="family-name" value={formData.lastName} onChange={(e) => handleInputChange('lastName', e.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="m-email">{t('membership.email')} {R}</label>
                <Input id="m-email" type="email" required autoComplete="email" value={formData.email} onChange={(e) => handleInputChange('email', e.target.value)} />
              </div>
              <div className={styles.formField}>
                <label className={styles.label} htmlFor="m-phone">{t('membership.phone')} {R}</label>
                <Input id="m-phone" type="tel" required autoComplete="tel" value={formData.phone} onChange={(e) => handleInputChange('phone', e.target.value)} />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className={styles.stepBody}>
              <MembershipTypeChoice show="summary" fees={fees} value={formData.membershipType} onChange={() => {}} />
              <MoreSection label={t('forms.membership.more')}>
                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-dob">{t('membership.dateOfBirth')}</label>
                    <Input id="m-dob" type="date" value={formData.dateOfBirth} onChange={(e) => handleInputChange('dateOfBirth', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-community">{t('membership.community')}</label>
                    <Input id="m-community" value={formData.community} onChange={(e) => handleInputChange('community', e.target.value)} />
                  </div>
                  <div className={`${styles.formField} ${styles.formFieldFull}`}>
                    <label className={styles.label} htmlFor="m-street">{t('membership.streetAddress')}</label>
                    <Input id="m-street" autoComplete="street-address" value={formData.street} onChange={(e) => handleInputChange('street', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-city">{t('membership.city')}</label>
                    <Input id="m-city" autoComplete="address-level2" value={formData.city} onChange={(e) => handleInputChange('city', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-state">{t('membership.state')}</label>
                    <Input id="m-state" autoComplete="address-level1" value={formData.state} onChange={(e) => handleInputChange('state', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-zip">{t('membership.zipCode')}</label>
                    <Input id="m-zip" autoComplete="postal-code" value={formData.zipCode} onChange={(e) => handleInputChange('zipCode', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-country">{t('membership.country')}</label>
                    <Input id="m-country" autoComplete="country-name" value={formData.country} onChange={(e) => handleInputChange('country', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-origin">{t('membership.countryOfOrigin')}</label>
                    <Combobox
                      id="m-origin"
                      value={formData.countryOfOrigin}
                      input={{ onChange: (e) => setCountrySearch(e.target.value), value: countrySearch }}
                      onOptionSelect={(e, data) => {
                        if (data.optionValue) {
                          handleInputChange('countryOfOrigin', data.optionValue);
                          setCountrySearch(data.optionValue);
                        }
                      }}
                      disabled={loadingCountries}
                    >
                      {filteredCountries.map((option) => <Option key={option.key} value={option.text}>{option.text}</Option>)}
                    </Combobox>
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-years">{t('membership.yearsInUS')}</label>
                    <Input id="m-years" type="number" value={formData.yearsInUS} onChange={(e) => handleInputChange('yearsInUS', e.target.value)} />
                  </div>
                  <div className={`${styles.formField} ${styles.formFieldFull}`}>
                    <label className={styles.label} htmlFor="m-occupation">{t('membership.occupation')}</label>
                    <Input id="m-occupation" value={formData.occupation} onChange={(e) => handleInputChange('occupation', e.target.value)} />
                  </div>
                  <div className={`${styles.formField} ${styles.formFieldFull}`}>
                    <label className={styles.label} htmlFor="m-skills">{t('membership.skills')}</label>
                    <Textarea id="m-skills" placeholder={t('membership.skillsPlaceholder')} value={formData.skills} onChange={(e) => handleInputChange('skills', e.target.value)} rows={2} />
                  </div>
                </div>
                <ChipGroup
                  legend={t('membership.ministryInterests')}
                  options={ministryOptions}
                  selected={formData.ministryInterests}
                  onChange={(key, on) => handleCheckboxChange('ministryInterests', key, on)}
                />
                <div className={styles.formGrid}>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-ename">{t('membership.contactName')}</label>
                    <Input id="m-ename" value={formData.emergencyName} onChange={(e) => handleInputChange('emergencyName', e.target.value)} />
                  </div>
                  <div className={styles.formField}>
                    <label className={styles.label} htmlFor="m-rel">{t('membership.relationship')}</label>
                    <Dropdown
                      id="m-rel"
                      value={relationshipOptions.find((o) => o.key === formData.emergencyRelationship)?.label || ''}
                      selectedOptions={formData.emergencyRelationship ? [formData.emergencyRelationship] : []}
                      onOptionSelect={(e, data) => handleInputChange('emergencyRelationship', data.optionValue || '')}
                    >
                      {relationshipOptions.map((option) => <Option key={option.key} value={option.key}>{option.label}</Option>)}
                    </Dropdown>
                  </div>
                  <div className={`${styles.formField} ${styles.formFieldFull}`}>
                    <label className={styles.label} htmlFor="m-ephone">{t('membership.emergencyPhone')}</label>
                    <Input id="m-ephone" type="tel" value={formData.emergencyPhone} onChange={(e) => handleInputChange('emergencyPhone', e.target.value)} />
                  </div>
                </div>
                <ChipGroup
                  legend={t('membership.communicationPreferences')}
                  options={communicationOptions}
                  selected={formData.communicationPreferences}
                  onChange={(key, on) => handleCheckboxChange('communicationPreferences', key, on)}
                />
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="m-hear">{t('membership.hearAbout')}</label>
                  <Dropdown
                    id="m-hear"
                    value={hearAboutOptions.find((o) => o.key === formData.hearAbout)?.label || ''}
                    selectedOptions={formData.hearAbout ? [formData.hearAbout] : []}
                    onOptionSelect={(e, data) => handleInputChange('hearAbout', data.optionValue || '')}
                  >
                    {hearAboutOptions.map((option) => <Option key={option.key} value={option.key}>{option.label}</Option>)}
                  </Dropdown>
                </div>
                <div className={styles.formField}>
                  <label className={styles.label} htmlFor="m-why">{t('membership.whyJoin')}</label>
                  <Textarea id="m-why" placeholder={t('membership.whyJoinPlaceholder')} value={formData.whyJoin} onChange={(e) => handleInputChange('whyJoin', e.target.value)} rows={3} />
                </div>
              </MoreSection>
              {!notOpen && <ShareWithLeader checked={shareWithLeader} onChange={setShareWithLeader} />}
            </div>
          )}

          {notOpen && step === 0 ? (
            // Not open where the parish is: only Notify me; changing the parish is in the picker above.
            <div className={styles.stepBody} style={{ marginTop: '18px' }}>
              <NotifyPanel
                program="membership"
                region={notOpen === 'none' ? '' : notOpen}
                diocese={diocese?.name}
                state={parishState}
                email={formData.email}
                language={lang}
                focusOnShow={Boolean(closedRegion)}
              />
            </div>
          ) : (
            <>
              <StepNav step={step} onBack={() => setStep((n) => Math.max(0, n - 1))}>
                <KitButton type="submit" variant="primary" disabled={isSubmitting || (step > 0 && !chosenType)}>
                  {step < 3 && t('forms.continue')}
                  {step === 3 && (isSubmitting
                    ? t('membership.join.opening')
                    : t('membership.join.payButton', { amount: formatMoney(chosenType.todayCents, lang) }))}
                </KitButton>
              </StepNav>
              {step === 3 && <Text className={styles.payNote}>{t('membership.join.payNote')}</Text>}
              {step === 3 && fees?.testMode && (
                <div className={styles.testNotice} role="note">
                  <b>{t('membership.join.testNotice.title')}</b> {t('membership.join.testNotice.text')}
                </div>
              )}
            </>
          )}

          {error && (
            <div role="alert" className={styles.formError}>
              <Text style={{ fontWeight: '600' }}>{t('membership.errorLabel')}</Text> <Text>{error}</Text>
            </div>
          )}
        </form>
      </FormBand>

      <div className={styles.container} style={{ marginTop: 'var(--section-y-md, 64px)' }}>
        <MembershipCanDo formId="membership-form" fees={fees} />
        <MembershipPlans formId="membership-form" fees={fees} onChoose={chooseType} />
      </div>
    </PageWrapper>
  );
}

export default MembershipPage;
