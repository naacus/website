import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Text, makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';
import {
  ArrowRight20Regular,
  Building24Regular,
  CalendarAdd20Regular,
  CalendarLtr24Regular,
  ChevronLeft16Regular,
  Heart24Regular,
  Location24Regular,
  Mail20Regular,
  Mail24Regular,
  PeopleCommunity24Regular,
  PersonAdd24Regular,
} from '@fluentui/react-icons';
import { colors, fonts } from '../config/theme';
import { featureFlags } from '../config/featureFlags';
import {
  buildConventionIcs,
  buildConventionJsonLd,
  convention2027,
  formatConventionDateRange,
  getConventionPhase,
  getConventionRegistrationUrl,
  getConventionUpdatesMailto,
  getDaysUntilConvention,
} from '../data/convention2027';
import { useAnalytics } from '../hooks/useAnalytics';
import { Button, Card, Container, ConventionVisual, Countdown, Eyebrow, IconTile, Section, SectionHeading } from '../components/ui';

const PAGE_URL = 'https://www.naacus.org/2027';
const JSON_LD_ID = 'convention-2027-jsonld';

const useStyles = makeStyles({
  tagline: {
    display: 'block',
    fontFamily: fonts.serif,
    fontStyle: 'italic',
    fontSize: '1.5rem',
    lineHeight: 1.35,
    color: colors.sun.main,
    margin: '0 0 12px',
  },
  // ── Event hero ──────────────────────────────────────────────
  hero: {
    position: 'relative',
    overflow: 'hidden',
    color: '#ffffff',
    backgroundColor: colors.primary.darkest,
    backgroundImage: `radial-gradient(ellipse 70% 80% at 80% 10%, rgba(0, 71, 185, 0.9) 0%, rgba(4, 26, 71, 0) 65%), radial-gradient(ellipse 50% 60% at 0% 100%, rgba(150, 201, 74, 0.16) 0%, rgba(4, 26, 71, 0) 60%)`,
    ...shorthands.padding('0', '32px'),
    paddingTop: 'calc(140px + var(--announcement-height, 0px))',
    paddingBottom: '120px',
    '@media (max-width: 768px)': {
      ...shorthands.padding('0', '20px'),
      paddingTop: 'calc(104px + var(--announcement-height, 0px))',
      paddingBottom: '96px',
    },
  },
  rays: {
    position: 'absolute',
    top: '-120px',
    right: '-160px',
    width: '760px',
    height: '760px',
    opacity: 0.22,
    pointerEvents: 'none',
    '@media (max-width: 960px)': { right: '-320px', opacity: 0.14 },
  },
  heroGrid: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.8fr)',
    alignItems: 'center',
    ...shorthands.gap('72px'),
    '@media (max-width: 960px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('56px'),
    },
  },
  backLink: {
    display: 'flex',
    width: 'fit-content',
    alignItems: 'center',
    ...shorthands.gap('6px'),
    marginBottom: '28px',
    fontSize: '0.875rem',
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.78)',
    textDecorationLine: 'none',
    ':hover': { color: '#ffffff', textDecorationLine: 'underline' },
  },
  title: {
    display: 'block',
    fontFamily: fonts.serif,
    fontSize: 'clamp(2.5rem, 5.2vw, 4.25rem)',
    lineHeight: 1.04,
    fontWeight: 600,
    letterSpacing: '-0.02em',
    color: '#ffffff',
    ...shorthands.margin('0', '0', '16px'),
  },
  partners: {
    display: 'block',
    fontSize: '1.05rem',
    fontWeight: 600,
    color: colors.leaf.bright,
    marginBottom: '24px',
  },
  lead: {
    display: 'block',
    maxWidth: '620px',
    fontSize: '1.15rem',
    lineHeight: 1.65,
    color: 'rgba(255, 255, 255, 0.86)',
    marginBottom: '32px',
  },
  heroMeta: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('16px', '28px'),
    marginBottom: '36px',
  },
  heroFact: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('10px'),
    fontSize: '1.05rem',
    fontWeight: 600,
    '& svg': { color: colors.sun.main },
  },
  ctaRow: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    ...shorthands.gap('14px'),
  },
  statusPill: {
    display: 'inline-flex',
    alignItems: 'center',
    ...shorthands.gap('10px'),
    ...shorthands.padding('10px', '18px'),
    ...shorthands.borderRadius('999px'),
    backgroundColor: colors.sun.main,
    color: colors.primary.darkest,
    fontWeight: 700,
  },
  visual: {
    justifySelf: 'center',
    width: '100%',
    maxWidth: '380px',
  },

  // ── Facts strip ─────────────────────────────────────────────
  factsSection: {
    position: 'relative',
    zIndex: 1,
    marginTop: '-56px',
    ...shorthands.padding('0', '32px'),
    '@media (max-width: 768px)': { ...shorthands.padding('0', '20px') },
  },
  facts: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('8px'),
    backgroundColor: '#ffffff',
    ...shorthands.borderRadius('20px'),
    ...shorthands.border('1px', 'solid', colors.surface.lineCool),
    boxShadow: '0 24px 48px -28px rgba(4, 26, 71, 0.35)',
    '@media (max-width: 960px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  fact: {
    display: 'flex',
    alignItems: 'flex-start',
    ...shorthands.gap('14px'),
    ...shorthands.padding('20px'),
  },
  factLabel: {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: 700,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: colors.leaf.text,
    marginBottom: '4px',
  },
  factValue: {
    display: 'block',
    fontSize: '1rem',
    fontWeight: 600,
    lineHeight: 1.4,
    color: colors.ink.strong,
  },

  // ── Schedule ────────────────────────────────────────────────
  timeline: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    '@media (max-width: 768px)': { gridTemplateColumns: '1fr' },
  },
  part: {
    position: 'relative',
    height: '100%',
    ...shorthands.padding('32px'),
    backgroundColor: '#ffffff',
    ...shorthands.borderRadius('16px'),
    ...shorthands.border('1px', 'solid', colors.surface.line),
    ...shorthands.borderTop('4px', 'solid', colors.leaf.main),
  },
  partFeatured: {
    ...shorthands.borderTop('4px', 'solid', colors.primary.main),
  },
  partLabel: {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: 700,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: colors.ink.muted,
    marginBottom: '12px',
  },
  partDate: {
    display: 'block',
    fontFamily: fonts.serif,
    fontSize: '1.75rem',
    fontWeight: 600,
    lineHeight: 1.2,
    color: colors.primary.main,
    marginBottom: '12px',
  },
  partTitle: {
    display: 'block',
    fontSize: '1.2rem',
    fontWeight: 700,
    color: colors.ink.strong,
    marginBottom: '6px',
  },
  partHost: {
    display: 'block',
    fontSize: '0.975rem',
    color: colors.ink.muted,
  },
  pending: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('12px'),
    marginTop: '28px',
    ...shorthands.padding('16px', '20px'),
    ...shorthands.borderRadius('12px'),
    backgroundColor: colors.sun.light,
    ...shorthands.border('1px', 'dashed', colors.sun.olive),
    color: colors.ink.body,
    fontSize: '0.975rem',
    '& svg': { color: colors.sun.olive, flexShrink: 0 },
  },

  // ── Get involved ────────────────────────────────────────────
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  cardTitle: {
    display: 'block',
    fontSize: '1.2rem',
    fontWeight: 700,
    color: colors.ink.strong,
    ...shorthands.margin('20px', '0', '8px'),
  },
  cardText: {
    display: 'block',
    fontSize: '0.975rem',
    lineHeight: 1.6,
    color: colors.ink.muted,
    marginBottom: '20px',
    flexGrow: 1,
  },
  cardInner: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },

  // ── Past convention + contact ───────────────────────────────
  closing: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 0.9fr)',
    alignItems: 'stretch',
    ...shorthands.gap('32px'),
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr' },
  },
  closingText: {
    display: 'block',
    fontSize: '1.05rem',
    lineHeight: 1.65,
    color: colors.ink.muted,
    ...shorthands.margin('0', '0', '24px'),
    maxWidth: '520px',
  },
  contactPanel: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    ...shorthands.padding('40px'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: colors.primary.main,
    backgroundImage: `linear-gradient(135deg, ${colors.primary.main} 0%, ${colors.primary.dark} 100%)`,
    color: '#ffffff',
  },
  contactTitle: {
    display: 'block',
    fontFamily: fonts.serif,
    fontSize: '1.6rem',
    fontWeight: 600,
    color: '#ffffff',
    marginBottom: '8px',
  },
  contactText: {
    display: 'block',
    color: 'rgba(255, 255, 255, 0.82)',
    marginBottom: '24px',
  },
});

/** The seal's sunburst: 16 rays around a sun disc, used as the event motif. */
function Sunburst({ className }) {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    const inner = i % 2 === 0 ? 70 : 90;
    return {
      x1: 380 + Math.cos(angle) * inner,
      y1: 380 + Math.sin(angle) * inner,
      x2: 380 + Math.cos(angle) * 380,
      y2: 380 + Math.sin(angle) * 380,
    };
  });
  return (
    <svg className={className} viewBox="0 0 760 760" aria-hidden="true" focusable="false">
      {rays.map((r, i) => (
        <line key={i} {...r} stroke={colors.sun.main} strokeWidth={i % 2 === 0 ? 2.5 : 1.25} strokeLinecap="round" />
      ))}
      <circle cx="380" cy="380" r="44" fill={colors.sun.main} />
    </svg>
  );
}

function Convention2027Page() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const navigate = useNavigate();
  const { trackConventionCTA, trackPageViewEvent } = useAnalytics();

  const locale = i18n.resolvedLanguage === 'fr' ? 'fr-FR' : 'en-US';
  const dateRange = formatConventionDateRange(convention2027.startDate, convention2027.endDate, locale);
  const phase = getConventionPhase();
  const registrationUrl = featureFlags.showConvention2027Registration ? getConventionRegistrationUrl() : null;
  const updatesMailto = getConventionUpdatesMailto();
  const description = t('convention2027Page.jsonLdDescription');

  useEffect(() => {
    trackPageViewEvent('Convention2027Page');
  }, [trackPageViewEvent]);

  // schema.org Event structured data for search engines.
  useEffect(() => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = JSON_LD_ID;
    script.textContent = JSON.stringify(buildConventionJsonLd(convention2027, { url: PAGE_URL, description }));
    document.getElementById(JSON_LD_ID)?.remove();
    document.head.appendChild(script);
    return () => script.remove();
  }, [description]);

  const icsHref = useMemo(
    () => `data:text/calendar;charset=utf-8,${encodeURIComponent(buildConventionIcs(convention2027, { url: PAGE_URL, description }))}`,
    [description]
  );

  const track = (action) => trackConventionCTA(action, 'page');
  const go = (path, action) => {
    track(action);
    navigate(path);
  };

  const scheduleCopy = {
    'acccrus-gathering': {
      title: t('convention2027Page.scheduleClergyTitle'),
      host: t('convention2027Page.scheduleClergyHost'),
    },
    'national-convention': {
      title: t('convention2027Page.scheduleConventionTitle'),
      host: t('convention2027Page.scheduleConventionHost'),
      featured: true,
    },
  };
  const scheduleParts = convention2027.schedule.map((part, index) => ({
    ...part,
    ...scheduleCopy[part.id],
    label: convention2027.schedule.length > 1 ? t(`convention2027Page.schedulePart${index + 1}`) : null,
  }));

  const facts = [
    { icon: <CalendarLtr24Regular />, label: t('convention2027Page.factWhen'), value: dateRange },
    { icon: <Location24Regular />, label: t('convention2027Page.factWhere'), value: convention2027.location },
    { icon: <PeopleCommunity24Regular />, label: t('convention2027Page.factWho'), value: t('convention2027Page.factWhoValue') },
    { icon: <Building24Regular />, label: t('convention2027Page.factFormat'), value: t('convention2027Page.factFormatValue') },
  ];

  return (
    <>
      {/* Event hero */}
      <section className={styles.hero} aria-labelledby="convention-2027-page-title">
        <Sunburst className={styles.rays} />
        <Container>
          <div className={styles.heroGrid}>
            <div>
              <a
                href="/events"
                className={styles.backLink}
                onClick={(event) => {
                  event.preventDefault();
                  go('/events', 'Back to events');
                }}
              >
                <ChevronLeft16Regular aria-hidden="true" />
                {t('convention2027Page.backToEvents')}
              </a>
              <Eyebrow tone="light">{t('convention2027Page.eyebrow')}</Eyebrow>
              <Text as="h1" id="convention-2027-page-title" className={styles.title}>
                {t('conference2027.title')}
              </Text>
              <Text as="p" className={styles.tagline}>{t('conference2027.tagline')}</Text>
              <Text className={styles.partners}>{t('convention2027Page.partners')}</Text>
              <Text as="p" className={styles.lead}>{t('convention2027Page.lead')}</Text>

              <div className={styles.heroMeta}>
                <span className={styles.heroFact}>
                  <CalendarLtr24Regular aria-hidden="true" />
                  {dateRange}
                </span>
                <span className={styles.heroFact}>
                  <Location24Regular aria-hidden="true" />
                  {convention2027.location}
                </span>
              </div>

              <div className={styles.heroMeta}>
                {phase === 'upcoming' && (
                  <Countdown
                    tone="light"
                    getDays={(now) => getDaysUntilConvention(now)}
                    ariaLabel={t('convention2027Page.countdownLabel')}
                    formatLabel={(days) =>
                      days === 0 ? t('convention2027Page.countdownToday') : t('convention2027Page.countdownDays', { count: days })
                    }
                  />
                )}
                {phase === 'live' && <span className={styles.statusPill}>{t('convention2027Page.liveNow')}</span>}
                {phase === 'past' && <span className={styles.statusPill}>{t('convention2027Page.pastEvent')}</span>}
              </div>

              <div className={styles.ctaRow}>
                {registrationUrl ? (
                  <Button
                    variant="sun"
                    size="lg"
                    href={registrationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    iconAfter={<ArrowRight20Regular />}
                    onClick={() => track('Register')}
                  >
                    {t('convention2027Page.ctaRegister')}
                  </Button>
                ) : (
                  <Button variant="sun" size="lg" href={updatesMailto} icon={<Mail20Regular />} onClick={() => track('Get updates')}>
                    {t('convention2027Page.ctaUpdates')}
                  </Button>
                )}
                {phase !== 'past' && (
                  <Button
                    variant="outlineLight"
                    size="lg"
                    href={icsHref}
                    download="naacus-convention-2027.ics"
                    icon={<CalendarAdd20Regular />}
                    onClick={() => track('Add to calendar')}
                  >
                    {t('convention2027Page.ctaCalendar')}
                  </Button>
                )}
              </div>
            </div>

            <div className={styles.visual}>
              <ConventionVisual framed />
            </div>
          </div>
        </Container>
      </section>

      {/* Key facts */}
      <div className={styles.factsSection}>
        <Container>
          <Text as="h2" className="visually-hidden">{t('convention2027Page.factsTitle')}</Text>
          <ul className={styles.facts}>
            {facts.map((fact) => (
              <li key={fact.label} className={styles.fact}>
                <IconTile tone="blue" size="md">{fact.icon}</IconTile>
                <span>
                  <span className={styles.factLabel}>{fact.label}</span>
                  <span className={styles.factValue}>{fact.value}</span>
                </span>
              </li>
            ))}
          </ul>
        </Container>
      </div>

      {/* Schedule */}
      <Section tone="white" aria-labelledby="convention-schedule-title">
        <Container>
          <SectionHeading
            id="convention-schedule-title"
            eyebrow={t('convention2027Page.scheduleEyebrow')}
            title={t('convention2027Page.scheduleTitle')}
            subtitle={t('convention2027Page.scheduleLead')}
          />
          <ol className={styles.timeline}>
            {scheduleParts.map((part) => (
              <li key={part.id}>
                <div className={mergeClasses(styles.part, part.featured && styles.partFeatured)}>
                  {part.label && <span className={styles.partLabel}>{part.label}</span>}
                  <span className={styles.partDate}>{formatConventionDateRange(part.startDate, part.endDate, locale)}</span>
                  <span className={styles.partTitle}>{part.title}</span>
                  <span className={styles.partHost}>{part.host}</span>
                </div>
              </li>
            ))}
          </ol>
          {!featureFlags.showConvention2027Programme && (
            <p className={styles.pending}>
              <CalendarLtr24Regular aria-hidden="true" />
              {t('convention2027Page.programmePending')}
            </p>
          )}
        </Container>
      </Section>

      {/* Get involved */}
      <Section tone="ivory" aria-labelledby="convention-involved-title">
        <Container>
          <SectionHeading
            id="convention-involved-title"
            eyebrow={t('convention2027Page.involvedEyebrow')}
            title={t('convention2027Page.involvedTitle')}
          />
          <div className={styles.cards}>
            <Card>
              <div className={styles.cardInner}>
                <IconTile tone="blue"><Mail24Regular /></IconTile>
                <Text as="h3" className={styles.cardTitle}>{t('convention2027Page.involvedUpdatesTitle')}</Text>
                <Text as="p" className={styles.cardText}>{t('convention2027Page.involvedUpdatesText')}</Text>
                <div>
                  <Button variant="link" href={updatesMailto} iconAfter={<ArrowRight20Regular />} onClick={() => track('Get updates (card)')}>
                    {convention2027.contactEmail}
                  </Button>
                </div>
              </div>
            </Card>
            <Card>
              <div className={styles.cardInner}>
                <IconTile tone="sun"><Heart24Regular /></IconTile>
                <Text as="h3" className={styles.cardTitle}>{t('convention2027Page.involvedVolunteerTitle')}</Text>
                <Text as="p" className={styles.cardText}>{t('convention2027Page.involvedVolunteerText')}</Text>
                <div>
                  <Button variant="link" href="/volunteer" iconAfter={<ArrowRight20Regular />} onClick={(event) => { event.preventDefault(); go('/volunteer', 'Volunteer'); }}>
                    {t('convention2027Page.involvedVolunteerCta')}
                  </Button>
                </div>
              </div>
            </Card>
            <Card>
              <div className={styles.cardInner}>
                <IconTile tone="leaf"><PersonAdd24Regular /></IconTile>
                <Text as="h3" className={styles.cardTitle}>{t('convention2027Page.involvedMemberTitle')}</Text>
                <Text as="p" className={styles.cardText}>{t('convention2027Page.involvedMemberText')}</Text>
                <div>
                  <Button variant="link" href="/membership" iconAfter={<ArrowRight20Regular />} onClick={(event) => { event.preventDefault(); go('/membership', 'Membership'); }}>
                    {t('convention2027Page.involvedMemberCta')}
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </Container>
      </Section>

      {/* Past convention + contact */}
      <Section tone="white" aria-labelledby="convention-past-title">
        <Container>
          <div className={styles.closing}>
            <div>
              <SectionHeading
                id="convention-past-title"
                eyebrow={t('convention2027Page.pastEyebrow')}
                title={t('convention2027Page.pastTitle')}
              />
              <Text as="p" className={styles.closingText}>{t('convention2027Page.pastText')}</Text>
              <Button variant="secondary" href="/2025" iconAfter={<ArrowRight20Regular />} onClick={(event) => { event.preventDefault(); go('/2025', 'View 2025 highlights'); }}>
                {t('convention2027Page.pastCta')}
              </Button>
            </div>
            <div className={styles.contactPanel}>
              <Text as="h2" className={styles.contactTitle}>{t('convention2027Page.contactTitle')}</Text>
              <Text as="p" className={styles.contactText}>{t('convention2027Page.contactText')}</Text>
              <div>
                <Button variant="sun" href={updatesMailto} icon={<Mail20Regular />} onClick={() => track('Contact convention team')}>
                  {convention2027.contactEmail}
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

export default Convention2027Page;
