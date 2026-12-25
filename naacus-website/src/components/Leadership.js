import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Dialog,
  DialogSurface,
  DialogBody,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button as FluentButton,
  makeStyles,
  mergeClasses,
  shorthands,
} from '@fluentui/react-components';
import { Dismiss24Regular } from '@fluentui/react-icons';
import { dataService } from '../services/dataService';
import { Button, Container, CtaBand, Eyebrow, Section } from './ui';

const SUNBURST = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  return { x2: 380 + 380 * Math.sin(a), y2: 380 - 380 * Math.cos(a) };
});

// Avatar tints for people without a portrait, cycled for variety.
const TINTS = [
  { bg: 'var(--surface-mist)', fg: 'var(--blue-700)' },
  { bg: 'var(--leaf-50)', fg: 'var(--leaf-700)' },
  { bg: 'var(--sun-50)', fg: '#6B6D00' },
];

const isOpen = (member) => !member?.name || member.name.trim().toLowerCase() === 'open';

const initialsOf = (name = '') => {
  const words = name
    .replace(/\b(Mrs?|Ms|Dr|Sr|Fr|Rev|Deacon|Mr)\.?\s+/gi, '')
    .replace(/,.*$/, '')
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÀ-ÿ]/.test(w) && !/^\(/.test(w));
  if (words.length === 0) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
};

const focus = {
  ':focus-visible': {
    outlineStyle: 'solid',
    outlineWidth: '3px',
    outlineColor: 'var(--blue-500)',
    outlineOffset: '2px',
    ...shorthands.borderRadius('6px'),
  },
};

const useStyles = makeStyles({
  hero: {
    position: 'relative',
    ...shorthands.overflow('hidden'),
    backgroundColor: 'var(--blue-950)',
    color: '#ffffff',
  },
  heroSun: {
    position: 'absolute',
    right: '-160px',
    top: '-260px',
    width: '820px',
    height: '820px',
    opacity: 0.1,
    pointerEvents: 'none',
  },
  heroInner: {
    position: 'relative',
    maxWidth: '1264px',
    ...shorthands.margin('0', 'auto'),
    ...shorthands.padding('72px', '32px', '80px'),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('18px'),
    '@media (max-width: 768px)': { ...shorthands.padding('40px', '20px', '56px') },
  },
  crumbList: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('6px'),
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    fontSize: '13px',
    color: '#AAB8D8',
  },
  crumbLink: {
    color: '#AAB8D8',
    textDecorationLine: 'none',
    ':hover': { color: '#ffffff', textDecorationLine: 'underline' },
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: '3px',
      outlineColor: 'var(--sun-300)',
      outlineOffset: '2px',
    },
  },
  heroTitle: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: '64px',
    lineHeight: 1.04,
    color: '#ffffff',
    '@media (max-width: 768px)': { fontSize: '42px' },
  },
  heroLede: {
    ...shorthands.margin('0'),
    maxWidth: '640px',
    fontSize: '19px',
    lineHeight: 1.65,
    color: 'var(--blue-100)',
  },
  jump: {
    display: 'flex',
    flexWrap: 'wrap',
    ...shorthands.gap('10px'),
    marginTop: '10px',
    // Phones: full-width buttons with equal margins.
    '@media (max-width: 640px)': { flexDirection: 'column', alignItems: 'stretch', alignSelf: 'stretch' },
  },

  headRow: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    ...shorthands.gap('12px'),
    marginBottom: '36px',
  },
  h2: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    letterSpacing: '-0.02em',
    fontSize: '40px',
    lineHeight: 1.1,
    color: 'var(--blue-950)',
    '@media (max-width: 768px)': { fontSize: '32px' },
  },
  muted: {
    ...shorthands.margin('0'),
    fontSize: '15px',
    lineHeight: 1.6,
    color: 'var(--ink-muted)',
  },

  leadPair: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('24px'),
    marginBottom: '24px',
    '@media (max-width: 900px)': { gridTemplateColumns: '1fr' },
  },
  leadCard: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('28px'),
    ...shorthands.padding('32px'),
    ...shorthands.borderRadius('24px'),
    backgroundColor: 'var(--surface-paper)',
    '@media (max-width: 560px)': { ...shorthands.gap('18px'), ...shorthands.padding('20px') },
  },
  leadAvatar: {
    width: '128px',
    height: '128px',
    fontSize: '42px',
    boxShadow: '0 0 0 6px #ffffff, 0 0 0 8px var(--line-warm)',
    '@media (max-width: 560px)': { width: '84px', height: '84px', fontSize: '28px', boxShadow: '0 0 0 4px #ffffff, 0 0 0 5px var(--line-warm)' },
  },
  leadBody: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('6px'),
  },
  role: {
    fontSize: '13px',
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--leaf-700)',
  },
  leadName: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '28px',
    '@media (max-width: 560px)': { fontSize: '22px' },
    lineHeight: 1.2,
    color: 'var(--blue-950)',
  },

  grid: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    // Non-overlapping width ranges: the style engine orders media rules by first use, not by width.
    '@media (min-width: 761px) and (max-width: 1024px)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
    '@media (min-width: 521px) and (max-width: 760px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 520px)': { gridTemplateColumns: '1fr', ...shorthands.gap('12px') },
  },
  card: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('14px'),
    ...shorthands.padding('24px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('20px'),
    backgroundColor: '#ffffff',
    // Phones: one column; the photo on the left, the name, role and "Read biography" stacked beside it.
    '@media (max-width: 520px)': {
      display: 'grid',
      gridTemplateColumns: 'auto minmax(0, 1fr)',
      alignItems: 'center',
      ...shorthands.gap('6px', '16px'),
      ...shorthands.padding('18px', '20px'),
      '& > :first-child': { gridRow: 'span 2' },
      '& > button': { gridColumn: '2', justifySelf: 'start' },
    },
  },
  cardAvatar: {
    width: '72px',
    height: '72px',
    fontSize: '24px',
    '@media (max-width: 520px)': { width: '60px', height: '60px', fontSize: '20px' },
  },
  cardText: {
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('4px'),
    flex: 1,
  },
  name: {
    ...shorthands.margin('0'),
    fontFamily: 'var(--font-sans)',
    fontSize: '17px',
    fontWeight: 600,
    lineHeight: 1.35,
    color: 'var(--blue-950)',
  },
  smallRole: {
    fontSize: '14px',
    lineHeight: 1.45,
    color: 'var(--ink-muted)',
  },
  bioLink: {
    ...shorthands.padding('0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    color: 'var(--blue-700)',
    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 600,
    textAlign: 'left',
    cursor: 'pointer',
    ':hover': { color: 'var(--blue-800)', textDecorationLine: 'underline' },
    ...focus,
  },
  avatar: {
    flexShrink: 0,
    display: 'grid',
    placeItems: 'center',
    ...shorthands.borderRadius('50%'),
    ...shorthands.overflow('hidden'),
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    backgroundColor: 'var(--blue-950)',
    color: 'var(--sun-300)',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },

  table: {
    listStyleType: 'none',
    ...shorthands.margin('0', '0', '24px'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    backgroundColor: '#ffffff',
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('22px'),
    ...shorthands.overflow('hidden'),
    '@media (min-width: 561px) and (max-width: 900px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('14px'),
    ...shorthands.padding('18px', '22px'),
    // Inner hairlines: drawn on every cell, the outer ones hidden by the table's own border.
    boxShadow: '1px 1px 0 var(--line-warm)',
  },
  rowAvatar: {
    width: '44px',
    height: '44px',
    fontSize: '16px',
  },
  openAvatar: {
    backgroundColor: 'transparent',
    ...shorthands.border('1.5px', 'dashed', 'var(--line-control)'),
  },
  rowText: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('2px'),
    minWidth: 0,
  },
  rowRole: {
    fontSize: '13.5px',
    lineHeight: 1.4,
    color: 'var(--ink-muted)',
  },
  rowName: {
    fontSize: '16.5px',
    fontWeight: 600,
    color: 'var(--blue-950)',
  },
  rowNameBtn: {
    ...shorthands.padding('0'),
    ...shorthands.border('none'),
    backgroundColor: 'transparent',
    fontFamily: 'inherit',
    textAlign: 'left',
    color: 'var(--blue-700)',
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(0, 71, 185, 0.35)',
    textUnderlineOffset: '3px',
    cursor: 'pointer',
    ':hover': { color: 'var(--blue-800)', textDecorationColor: 'currentColor' },
    ...focus,
  },
  rowOpen: {
    fontSize: '16.5px',
    fontWeight: 500,
    fontStyle: 'italic',
    color: 'var(--ink-muted)',
  },
  inlineLink: {
    fontWeight: 600,
    color: 'var(--blue-700)',
  },

  split: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 0.8fr) minmax(0, 1.2fr)',
    ...shorthands.gap('64px'),
    alignItems: 'start',
    '@media (max-width: 960px)': { gridTemplateColumns: '1fr', ...shorthands.gap('32px') },
  },
  splitHead: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    ...shorthands.gap('14px'),
  },
  eyebrow: { ...shorthands.margin('0') },
  adviserGrid: {
    listStyleType: 'none',
    ...shorthands.margin('0'),
    ...shorthands.padding('0'),
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('20px'),
    '@media (max-width: 560px)': { gridTemplateColumns: '1fr' },
  },
  adviser: {
    height: '100%',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('16px'),
    ...shorthands.padding('24px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    ...shorthands.borderRadius('20px'),
  },
  adviserAvatar: {
    width: '60px',
    height: '60px',
    fontSize: '20px',
    backgroundColor: 'var(--sun-50)',
    color: '#6B5A00',
  },

  dialog: {
    maxWidth: '640px',
    ...shorthands.borderRadius('24px'),
    '@media (max-width: 768px)': { maxWidth: '95vw' },
  },
  dialogHead: {
    display: 'flex',
    alignItems: 'center',
    ...shorthands.gap('16px'),
  },
  dialogTitle: {
    fontFamily: 'var(--font-serif)',
    fontWeight: 600,
    fontSize: '26px',
    lineHeight: 1.2,
    color: 'var(--blue-950)',
  },
  dialogText: {
    ...shorthands.margin('0', '0', '14px'),
    fontSize: '16px',
    lineHeight: 1.7,
    color: 'var(--ink-body)',
  },
});

function Avatar({ member, className, index = 0, tinted = false }) {
  const styles = useStyles();
  const tint = TINTS[index % TINTS.length];
  if (member.photo) {
    return (
      <span className={mergeClasses(styles.avatar, className)} aria-hidden="true">
        <img src={member.photo} alt="" className={styles.avatarImg} width="128" height="128" loading="lazy" decoding="async" />
      </span>
    );
  }
  return (
    <span
      className={mergeClasses(styles.avatar, className)}
      style={tinted ? { backgroundColor: tint.bg, color: tint.fg } : undefined}
      aria-hidden="true"
    >
      {initialsOf(member.name)}
    </span>
  );
}

function Leadership() {
  const { t } = useTranslation();
  const styles = useStyles();
  const [selected, setSelected] = useState(null);
  const [board, setBoard] = useState([]);
  const [advisers, setAdvisers] = useState([]);
  const [coordinations, setCoordinations] = useState([]);
  const [trainingPrograms, setTrainingPrograms] = useState([]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      dataService.getLeadershipBoard(),
      dataService.getLeadershipAdvisers(),
      dataService.getLeadershipCoordinations(),
      dataService.getLeadershipTrainingPrograms(),
    ]).then(([b, a, c, p]) => {
      if (!alive) return;
      setBoard(Array.isArray(b) ? b : []);
      setAdvisers(Array.isArray(a) ? a : []);
      setCoordinations(Array.isArray(c) ? c : []);
      setTrainingPrograms(Array.isArray(p) ? p : []);
    });
    return () => { alive = false; };
  }, []);

  const officers = board.filter((m) => !isOpen(m));
  const lead = officers.slice(0, 2);
  const rest = officers.slice(2);
  const namedAdvisers = advisers.filter((m) => !isOpen(m));
  const openRoles = coordinations.filter(isOpen).length + board.filter(isOpen).length;
  const email = t('contact.emailValue');

  const bioButton = (member, className) =>
    member.bio ? (
      <button
        type="button"
        className={className || styles.bioLink}
        onClick={() => setSelected(member)}
        aria-label={t('leadership.readBioOf', { name: member.name })}
      >
        {t('leadership.readBio')} <span aria-hidden="true">→</span>
      </button>
    ) : null;

  return (
    <>
      <section className={styles.hero} aria-labelledby="leadership-title">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 760 760" className={styles.heroSun}>
          <g stroke="#FFF687" strokeWidth="3">
            {SUNBURST.map((r, i) => <line key={i} x1="380" y1="380" x2={r.x2} y2={r.y2} />)}
          </g>
          <circle cx="380" cy="380" r="44" fill="#FFF687" />
        </svg>
        <div className={styles.heroInner}>
          <nav aria-label={t('header.breadcrumb')}>
            <ol className={styles.crumbList}>
              <li><Link to="/" className={styles.crumbLink}>{t('header.nav.home')}</Link></li>
              <li><span aria-hidden="true">/ </span><Link to="/about" className={styles.crumbLink}>{t('header.nav.about')}</Link></li>
              <li aria-current="page"><span aria-hidden="true">/ </span>{t('leadership.title')}</li>
            </ol>
          </nav>
          <h1 id="leadership-title" className={styles.heroTitle}>{t('leadership.heroTitle')}</h1>
          <p className={styles.heroLede}>{t('leadership.intro')}</p>
          <nav aria-label={t('leadership.onThisPage')} className={styles.jump}>
            <Button variant="sun" size="md" href="#officers">{t('leadership.nationalExecutiveOfficers')}</Button>
            {coordinations.length > 0 && (
              <Button variant="outlineLight" size="md" href="#coordinators">{t('leadership.coordinatorsShort')}</Button>
            )}
            {namedAdvisers.length > 0 && (
              <Button variant="outlineLight" size="md" href="#advisers">{t('leadership.advisersTitle')}</Button>
            )}
          </nav>
        </div>
      </section>

      {officers.length > 0 && (
        <Section tone="white" id="officers" aria-labelledby="officers-title">
          <Container>
            <div className={styles.headRow}>
              <h2 id="officers-title" className={styles.h2}>{t('leadership.nationalExecutiveOfficers')}</h2>
            </div>
            <div className={styles.leadPair}>
              {lead.map((member) => (
                <article key={member.name} className={styles.leadCard}>
                  <Avatar member={member} className={styles.leadAvatar} />
                  <div className={styles.leadBody}>
                    <span className={styles.role}>{member.title}</span>
                    <h3 className={styles.leadName}>{member.name}</h3>
                    {bioButton(member)}
                  </div>
                </article>
              ))}
            </div>
            {rest.length > 0 && (
              <ul className={styles.grid}>
                {rest.map((member, index) => (
                  <li key={member.name}>
                    <article className={styles.card}>
                      <Avatar member={member} className={styles.cardAvatar} index={index} tinted />
                      <div className={styles.cardText}>
                        <h3 className={styles.name}>{member.name}</h3>
                        <span className={styles.smallRole}>{member.title}</span>
                      </div>
                      {bioButton(member)}
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </Container>
        </Section>
      )}

      {coordinations.length > 0 && (
        <Section tone="paper" id="coordinators" aria-labelledby="coordinators-title">
          <Container>
            <div className={styles.headRow}>
              <h2 id="coordinators-title" className={styles.h2}>{t('leadership.coordinatorsTitle')}</h2>
            </div>
            <ul className={styles.table}>
              {coordinations.map((member, index) => (
                <li key={`${member.title}-${index}`} className={styles.row}>
                  {isOpen(member)
                    ? <span className={mergeClasses(styles.avatar, styles.rowAvatar, styles.openAvatar)} aria-hidden="true" />
                    : <Avatar member={member} className={styles.rowAvatar} index={index} tinted />}
                  <span className={styles.rowText}>
                    <span className={styles.rowRole}>{member.title}</span>
                    {isOpen(member) ? (
                      <span className={styles.rowOpen}>{t('leadership.openRole')}</span>
                    ) : member.bio ? (
                      <button
                        type="button"
                        className={mergeClasses(styles.rowName, styles.rowNameBtn)}
                        onClick={() => setSelected(member)}
                        aria-label={t('leadership.readBioOf', { name: member.name })}
                      >
                        {member.name}
                      </button>
                    ) : (
                      <span className={styles.rowName}>{member.name}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {openRoles > 0 && (
              <p className={styles.muted}>
                {t('leadership.openRolesNote', { count: openRoles })}{' '}
                <a className={styles.inlineLink} href={`mailto:${email}?subject=${encodeURIComponent(t('leadership.openRolesSubject'))}`}>
                  {t('leadership.writeToExecutive')}
                </a>
              </p>
            )}
          </Container>
        </Section>
      )}

      {trainingPrograms.length > 0 && (
        <Section tone="white" aria-labelledby="training-title">
          <Container>
            <div className={styles.headRow}>
              <h2 id="training-title" className={styles.h2}>{t('leadership.trainingProgramsTitle')}</h2>
            </div>
            <ul className={styles.grid}>
              {trainingPrograms.map((program) => (
                <li key={program.id}>
                  <article className={styles.card}>
                    <h3 className={styles.name}>{t(`leadership.trainingPrograms.items.${program.id}.title`)}</h3>
                    <p className={styles.muted}>{t(`leadership.trainingPrograms.items.${program.id}.description`)}</p>
                  </article>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      )}

      {namedAdvisers.length > 0 && (
        <Section tone="white" id="advisers" aria-labelledby="advisers-title">
          <Container>
            <div className={styles.split}>
              <div className={styles.splitHead}>
                <Eyebrow as="span" className={styles.eyebrow}>{t('leadership.nationalAdvisoryBoard')}</Eyebrow>
                <h2 id="advisers-title" className={styles.h2}>{t('leadership.advisersTitle')}</h2>
                <p className={styles.muted} style={{ fontSize: '17px', lineHeight: 1.7 }}>{t('leadership.advisersText')}</p>
              </div>
              <ul className={styles.adviserGrid}>
                {namedAdvisers.map((member) => (
                  <li key={member.name}>
                    <article className={styles.adviser}>
                      <Avatar member={member} className={styles.adviserAvatar} />
                      <div className={styles.cardText}>
                        <h3 className={styles.name}>{member.name}</h3>
                        <span className={styles.smallRole}>{member.title}</span>
                        {bioButton(member)}
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </Section>
      )}

      <CtaBand
        title={t('leadership.ctaTitle')}
        text={t('leadership.ctaText')}
        primary={t('header.becomeMember')}
        primaryHref="/membership"
        secondary={t('about.ctaSecondary')}
        secondaryHref="/volunteer"
      />

      <Dialog open={Boolean(selected)} onOpenChange={(_, data) => { if (!data.open) setSelected(null); }}>
        <DialogSurface className={styles.dialog}>
          {selected && (
            <DialogBody>
              <DialogTitle
                action={
                  <FluentButton appearance="subtle" icon={<Dismiss24Regular />} aria-label={t('leadership.close')} onClick={() => setSelected(null)} />
                }
              >
                <span className={styles.dialogHead}>
                  <Avatar member={selected} className={styles.rowAvatar} />
                  <span>
                    <span className={styles.dialogTitle}>{selected.name}</span>
                    <span className={styles.smallRole} style={{ display: 'block' }}>{selected.title}</span>
                  </span>
                </span>
              </DialogTitle>
              <DialogContent>
                {(selected.bio || '').split('\n').filter((p) => p.trim()).map((paragraph, index) => (
                  <p key={index} className={styles.dialogText}>{paragraph}</p>
                ))}
              </DialogContent>
              <DialogActions>
                <Button variant="secondary" size="md" onClick={() => setSelected(null)}>{t('leadership.close')}</Button>
              </DialogActions>
            </DialogBody>
          )}
        </DialogSurface>
      </Dialog>
    </>
  );
}

export default Leadership;
