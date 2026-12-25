import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  makeStyles,
  shorthands,
  Text,
  Input,
  Textarea,
  Button,
  Field,
  mergeClasses,
} from '@fluentui/react-components';
import { useAnalytics } from '../hooks/useAnalytics';
import { colors } from '../config/theme';
import { Card, Container, IconTile, Section, SectionHeading } from './ui';
import {
  Mail24Regular,
  PeopleAdd24Regular,
  Globe24Regular,
  PersonHeart24Regular,
} from '@fluentui/react-icons';

const useStyles = makeStyles({
  layout: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 5fr) minmax(0, 7fr)',
    ...shorthands.gap('64px'),
    alignItems: 'start',
    '@media (max-width: 960px)': {
      gridTemplateColumns: '1fr',
      ...shorthands.gap('8px'),
    },
  },
  details: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    ...shorthands.gap('16px'),
    '@media (max-width: 560px)': {
      gridTemplateColumns: '1fr',
    },
  },
  detailCard: {
    ...shorthands.padding('24px'),
    ...shorthands.gap('16px'),
  },
  itemTitle: {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: '600',
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: colors.ink.muted,
    marginBottom: '4px',
  },
  itemText: {
    display: 'block',
    fontSize: '1.02rem',
    fontWeight: '500',
    color: colors.ink.strong,
    lineHeight: '1.45',
  },
  contactLink: {
    color: colors.primary.main,
    fontWeight: '600',
    textDecorationLine: 'none',
    ':hover': {
      textDecorationLine: 'underline',
      textUnderlineOffset: '3px',
    },
  },
  formContainer: {
    gridColumn: '1 / -1',
    marginTop: '8px',
    display: 'flex',
    flexDirection: 'column',
    ...shorthands.gap('20px'),
  },
  // Contact page: details on the left, the form in the right column.
  formSide: {
    gridColumn: 'auto',
    marginTop: '0',
    ...shorthands.padding('32px'),
    ...shorthands.borderRadius('24px'),
    ...shorthands.border('1px', 'solid', 'var(--line-warm)'),
    boxShadow: '0 20px 40px -28px rgba(4, 26, 71, 0.3)',
  },
});

function Contact({ showForm = true, asPage = false }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { trackForm } = useAnalytics();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    organization: '',
    message: ''
  });

  // Track form open event
  useEffect(() => {
    if (showForm) {
      trackForm('ContactForm', 'form_start');
    }
  }, [showForm, trackForm]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    trackForm('ContactForm', 'form_submit', {
      email: formData.email,
      name: formData.name,
      organization: formData.organization
    });
    // This will be integrated with Microsoft 365 services
    alert('Thank you for your interest! Form submission will be integrated with Microsoft 365 services.');
    console.log('Form data:', formData);
  };

  const email = t('contact.emailValue');
  const details = [
    {
      key: 'email',
      icon: <Mail24Regular />,
      label: t('contact.emailLabel'),
      value: <a href={`mailto:${email}`} className={styles.contactLink}>{email}</a>,
    },
    {
      key: 'join',
      icon: <PeopleAdd24Regular />,
      label: t('contact.joinUsLabel'),
      value: t('contact.joinUsValue'),
    },
    {
      key: 'community',
      icon: <Globe24Regular />,
      label: t('contact.communityLabel'),
      value: t('contact.communityValue'),
    },
    {
      key: 'spiritual',
      icon: <PersonHeart24Regular />,
      label: t('contact.spiritualDirectorLabel'),
      value: <a href={`mailto:${email}`} className={styles.contactLink}>{email}</a>,
    },
  ];

  return (
    <Section id="contact" tone={asPage ? 'white' : 'ivory'} aria-labelledby={asPage ? 'page-title' : 'contact-title'}>
      <Container>
        <div className={styles.layout}>
          {!asPage && (
            <SectionHeading
              id="contact-title"
              eyebrow={t('contact.eyebrow')}
              title={t('contact.title')}
              subtitle={t('contact.description')}
            />
          )}
          <div className={styles.details}>
            {details.map((item, index) => (
              <Card key={item.key} variant="outline" className={styles.detailCard}>
                <IconTile size="md" tone={index % 2 === 0 ? 'blue' : 'sun'}>{item.icon}</IconTile>
                <div>
                  <Text className={styles.itemTitle}>{item.label}</Text>
                  <Text className={styles.itemText}>{item.value}</Text>
                </div>
              </Card>
            ))}
          </div>
          {showForm && (
            <form className={mergeClasses(styles.formContainer, asPage && styles.formSide)} onSubmit={handleSubmit}>
              <Field label={t('contact.nameLabel')} required>
                <Input name="name" value={formData.name} onChange={handleChange} required placeholder={t('contact.namePlaceholder')} />
              </Field>
              <Field label={t('contact.emailFieldLabel')} required>
                <Input type="email" name="email" value={formData.email} onChange={handleChange} required placeholder={t('contact.emailPlaceholder')} />
              </Field>
              <Field label={t('contact.parishLabel')}>
                <Input name="organization" value={formData.organization} onChange={handleChange} placeholder={t('contact.parishPlaceholder')} />
              </Field>
              <Field label={t('contact.messageLabel')} required>
                <Textarea name="message" value={formData.message} onChange={handleChange} required rows={5} placeholder={t('contact.messagePlaceholder')} />
              </Field>
              <div>
                <Button appearance="primary" size="large" type="submit">
                  {t('contact.sendButton')}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Container>
    </Section>
  );
}

export default Contact;
