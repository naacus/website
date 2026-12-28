import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  makeStyles,
  shorthands,
  tokens,
  Text,
  Button,
  Input,
  Combobox,
  Dropdown,
  Option,
  Checkbox,
  Textarea,
  Card,
  Spinner,
} from '@fluentui/react-components';
import PageWrapper from '../components/PageWrapper';
import MembershipCanDo from '../components/membership/MembershipCanDo';
import MembershipPlans from '../components/membership/MembershipPlans';
import MembershipTypeChoice from '../components/membership/MembershipTypeChoice';
import ParishFinder from '../components/ParishFinder';
import { fetchMembershipFees, formatMoney, joinMembership } from '../services/membershipApi';
import { isPrerender } from '../utils/motion';
import { useAnalytics } from '../hooks/useAnalytics';
import { fetchCountries, formatCountriesForDropdown } from '../services/countryService';
import { NAACUS_2025_PHOTOS } from '../data/naacus2025Photos';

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
    gridTemplateColumns: 'repeat(2, 1fr)',
    ...shorthands.gap('20px'),
    marginBottom: '24px',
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
  const [fees, setFees] = useState(null);
  const [feesFailed, setFeesFailed] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [honeypot, setHoneypot] = useState('');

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
      if (saved && typeof saved === 'object') setFormData((prev) => ({ ...prev, ...saved }));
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

  const handleParishSelect = (parishData) => {
    setFormData(prev => ({
      ...prev,
      parishName: parishData.parishName,
      parishCity: parishData.parishCity,
      parishState: parishData.parishState,
      diocese: parishData.diocese,
    }));
  };

  const chosenType = fees?.types.find((type) => type.key === formData.membershipType) || null;
  const lang = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';

  const chooseType = (key) => {
    setFormData((prev) => ({ ...prev, membershipType: key }));
    document.getElementById('membership-form')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!chosenType) return;
    setIsSubmitting(true);
    setError(null);
    try {
      // Kept for the round trip to Stripe, without what the parish lookup filled in (picked again).
      // Best effort: blocked or full storage never stops the application.
      const { parishName, parishCity, parishState, diocese, ...draft } = formData; // eslint-disable-line no-unused-vars
      try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* not kept */ }
      const { checkoutUrl } = await joinMembership({ ...formData, language: lang, website: honeypot });
      window.location.assign(checkoutUrl);
    } catch (err) {
      const messages = {
        missing_fields: t('membership.join.errors.missing'),
        type_unavailable: t('membership.join.errors.type'),
        group_size: t('membership.join.errors.groupSize'),
        too_many_requests: t('membership.join.errors.busy'),
      };
      setError(messages[err.code] || t('membership.join.errors.unavailable'));
      setIsSubmitting(false);
    }
  };

  return (
    <PageWrapper
      hero={{
        eyebrow: t('header.nav.membership'),
        title: t('membership.heroTitle'),
        lede: t('membership.subtitle'),
        photo: NAACUS_2025_PHOTOS.friendsDress.src,
        photoAlt: t(NAACUS_2025_PHOTOS.friendsDress.altKey),
      }}
    >
      <div className={styles.container}>

        <MembershipCanDo formId="membership-form" fees={fees} />
        <MembershipPlans formId="membership-form" fees={fees} onChoose={chooseType} />

        <form id="membership-form" onSubmit={handleSubmit} style={{ scrollMarginTop: '96px' }}>
          {cancelled && (
            <div role="status" className={styles.notice}>{t('membership.join.cancelled')}</div>
          )}
          {/* Left empty by people; robots fill it in. */}
          <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
            <label htmlFor="membership-website">Website</label>
            <input id="membership-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
          </div>
          {/* Simplified Essential Information Only */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.personalInfo')}</Text>
            <Text style={{ 
              fontSize: '0.95rem', 
              color: tokens.colorNeutralForeground2, 
              marginBottom: '20px',
              display: 'block'
            }}>
              Join NAACUS today with just a few essential details. You can complete your full profile later.
            </Text>
            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.firstName')} <span className={styles.required}>{t('membership.required')}</span>
                </label>
                <Input
                  required
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.lastName')} <span className={styles.required}>{t('membership.required')}</span>
                </label>
                <Input
                  required
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.email')} <span className={styles.required}>{t('membership.required')}</span>
                </label>
                <Input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.phone')} <span className={styles.required}>{t('membership.required')}</span>
                </label>
                <Input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>{t('membership.dateOfBirth')}</label>
                <Input
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                />
              </div>
            </div>
          </Card>

          {/* Address Information - Hidden */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.address')}</Text>
            <div className={styles.formGrid}>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>
                  {t('membership.streetAddress')}
                </label>
                <Input
                  value={formData.street}
                  onChange={(e) => handleInputChange('street', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.city')}
                </label>
                <Input
                  value={formData.city}
                  onChange={(e) => handleInputChange('city', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.state')}
                </label>
                <Input
                  value={formData.state}
                  onChange={(e) => handleInputChange('state', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>
                  {t('membership.zipCode')}
                </label>
                <Input
                  value={formData.zipCode}
                  onChange={(e) => handleInputChange('zipCode', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>{t('membership.country')}</label>
                <Input
                  value={formData.country}
                  onChange={(e) => handleInputChange('country', e.target.value)}
                />
              </div>
            </div>
          </Card>

          {/* Parish Information */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.parishInfo')}</Text>
            <ParishFinder onParishSelect={handleParishSelect} formData={formData} />
            <div className={styles.formGridWithTopMargin}>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.community')}</label>
                <Input
                  value={formData.community}
                  onChange={(e) => handleInputChange('community', e.target.value)}
                  placeholder="e.g. Nigerian Catholic Community, Cameroon Catholic Community..."
                />
              </div>
            </div>
          </Card>

          {/* Background Information - Hidden */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.backgroundExperience')}</Text>
            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.label}>{t('membership.countryOfOrigin')}</label>
                <Combobox
                  value={formData.countryOfOrigin}
                  input={{
                    onChange: (e) => setCountrySearch(e.target.value),
                    value: countrySearch,
                  }}
                  onOptionSelect={(e, data) => {
                    if (data.optionValue) {
                      handleInputChange('countryOfOrigin', data.optionValue);
                      setCountrySearch(data.optionValue);
                    }
                  }}
                  disabled={loadingCountries}
                  placeholder={loadingCountries ? 'Loading countries...' : 'Type to search'}
                >
                  {filteredCountries.map(option => (
                    <Option key={option.key} value={option.text}>
                      {option.text}
                    </Option>
                  ))}
                </Combobox>
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>{t('membership.yearsInUS')}</label>
                <Input
                  type="number"
                  value={formData.yearsInUS}
                  onChange={(e) => handleInputChange('yearsInUS', e.target.value)}
                />
              </div>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.occupation')}</label>
                <Input
                  value={formData.occupation}
                  onChange={(e) => handleInputChange('occupation', e.target.value)}
                />
              </div>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.skills')}</label>
                <Textarea
                  placeholder={t('membership.skillsPlaceholder')}
                  value={formData.skills}
                  onChange={(e) => handleInputChange('skills', e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </Card>

          {/* Membership Type & Interests - Hidden */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.membershipDetails')}</Text>
            <div className={styles.formGrid}>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                {fees && <MembershipTypeChoice fees={fees} value={formData.membershipType} onChange={(key) => handleInputChange('membershipType', key)} />}
                {!fees && !feesFailed && <Spinner size="small" label={t('membership.join.loading')} />}
                {feesFailed && <div role="alert" className={styles.notice}>{t('membership.join.errors.unavailable')}</div>}
              </div>
              
              {/* Group Membership Fields - Show when group option selected */}
              {(formData.membershipType === 'group_small' || formData.membershipType === 'group_large') && (
                <>
                  <div className={`${styles.formField} ${styles.formFieldFull}`}>
                    <label className={styles.label}>
                      {t('membership.organizationName') || 'Organization Name'} <span className={styles.required}>*</span>
                    </label>
                    <Input
                      required
                      value={formData.organization}
                      onChange={(e) => handleInputChange('organization', e.target.value)}
                      placeholder={t('membership.organizationPlaceholder') || 'Enter organization name'}
                    />
                  </div>
                  <div className={`${styles.formField} ${styles.formFieldFull}`}>
                    <label className={styles.label}>
                      {t('membership.memberCount') || 'Number of Members'} <span className={styles.required}>*</span>
                    </label>
                    <Input
                      type="number"
                      required
                      min="2"
                      value={formData.groupMemberCount}
                      onChange={(e) => handleInputChange('groupMemberCount', e.target.value)}
                      placeholder={t('membership.memberCountPlaceholder') || 'Enter number of members'}
                    />
                  </div>
                </>
              )}
              
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.ministryInterests')}</label>
                <div className={styles.checkboxGroup}>
                  {ministryOptions.map((option) => (
                    <Checkbox
                      key={option.key}
                      label={option.label}
                      checked={formData.ministryInterests.includes(option.key)}
                      onChange={(e, data) => handleCheckboxChange('ministryInterests', option.key, data.checked)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Emergency Contact - Hidden */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.emergencyContact')}</Text>
            <div className={styles.formGrid}>
              <div className={styles.formField}>
                <label className={styles.label}>{t('membership.contactName')}</label>
                <Input
                  value={formData.emergencyName}
                  onChange={(e) => handleInputChange('emergencyName', e.target.value)}
                />
              </div>
              <div className={styles.formField}>
                <label className={styles.label}>{t('membership.relationship')}</label>
                <Dropdown
                  value={formData.emergencyRelationship}
                  onOptionSelect={(e, data) => handleInputChange('emergencyRelationship', data.optionValue || '')}
                >
                  <Option value="">Select a relationship</Option>
                  {relationshipOptions.map(option => (
                    <Option key={option.key} value={option.key}>{option.label}</Option>
                  ))}
                </Dropdown>
              </div>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.emergencyPhone')}</label>
                <Input
                  type="tel"
                  value={formData.emergencyPhone}
                  onChange={(e) => handleInputChange('emergencyPhone', e.target.value)}
                />
              </div>
            </div>
          </Card>

          {/* Additional Information */}
          <Card className={styles.formCard}>
            <Text className={styles.sectionTitle}>{t('membership.additionalInfo')}</Text>
            <div className={styles.formGrid}>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.communicationPreferences')}</label>
                <div className={styles.checkboxGroup}>
                  {communicationOptions.map((option) => (
                    <Checkbox
                      key={option.key}
                      label={option.label}
                      checked={formData.communicationPreferences.includes(option.key)}
                      onChange={(e, data) => handleCheckboxChange('communicationPreferences', option.key, data.checked)}
                    />
                  ))}
                </div>
              </div>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.hearAbout')}</label>
                <Dropdown
                  value={formData.hearAbout}
                  onOptionSelect={(e, data) => handleInputChange('hearAbout', data.optionValue || '')}
                >
                  <Option value="">Select an option</Option>
                  {hearAboutOptions.map(option => (
                    <Option key={option.key} value={option.key}>{option.label}</Option>
                  ))}
                </Dropdown>
              </div>
              <div className={`${styles.formField} ${styles.formFieldFull}`}>
                <label className={styles.label}>{t('membership.whyJoin')}</label>
                <Textarea
                  placeholder={t('membership.whyJoinPlaceholder')}
                  value={formData.whyJoin}
                  onChange={(e) => handleInputChange('whyJoin', e.target.value)}
                  rows={4}
                />
              </div>
            </div>
          </Card>

          <Button
            appearance="primary"
            size="large"
            type="submit"
            className={styles.submitButton}
            disabled={isSubmitting || !chosenType}
          >
            {isSubmitting ? (
              <>
                <Spinner size="tiny" style={{ marginRight: '8px' }} />
                {t('membership.join.opening')}
              </>
            ) : (
              chosenType ? t('membership.join.payButton', { amount: formatMoney(chosenType.todayCents, lang) }) : t('membership.submitButton')
            )}
          </Button>
          <Text className={styles.payNote}>{t('membership.join.payNote')}</Text>
          {fees?.testMode && (
            <div className={styles.testNotice} role="note">
              <b>{t('membership.join.testNotice.title')}</b> {t('membership.join.testNotice.text')}
            </div>
          )}

          {error && (
            <div role="alert" style={{
              marginTop: '24px',
              padding: '16px',
              backgroundColor: '#fde7e9',
              borderRadius: '8px',
              color: '#d13438',
              textAlign: 'center',
            }}>
              <Text style={{ fontWeight: '600' }}>{t('membership.errorLabel')}</Text>
              <Text>{error}</Text>
            </div>
          )}
        </form>
      </div>
    </PageWrapper>
    );
  }

export default MembershipPage;
