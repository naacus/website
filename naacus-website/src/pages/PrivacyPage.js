import React from "react";
import { useTranslation } from "react-i18next";
import {
  makeStyles,
  shorthands,
  tokens,
  Text,
} from "@fluentui/react-components";
import PageWrapper from "../components/PageWrapper";

const SECTIONS = [
  { id: 'privacy-1', title: 'Introduction' },
  { id: 'privacy-2', title: 'Information we collect' },
  { id: 'privacy-3', title: 'How we use your information' },
  { id: 'privacy-4', title: 'Sharing your information' },
  { id: 'privacy-5', title: 'Cookies and tracking technologies' },
  { id: 'privacy-6', title: 'Data security' },
  { id: 'privacy-7', title: 'Data retention' },
  { id: 'privacy-8', title: 'Your privacy rights' },
  { id: 'privacy-9', title: 'Children’s privacy' },
  { id: 'privacy-10', title: 'Contact information' },
  { id: 'privacy-11', title: 'California privacy rights (CCPA)' },
  { id: 'privacy-12', title: 'Policy changes' },
];

const useStyles = makeStyles({
  wrapper: {
    width: "100%",
  },
  container: {
    display: "grid",
    gridTemplateColumns: "240px minmax(0, 1fr)",
    ...shorthands.gap("56px"),
    alignItems: "start",
    "@media (max-width: 960px)": { gridTemplateColumns: "1fr", ...shorthands.gap("32px") },
  },
  toc: {
    position: "sticky",
    top: "calc(var(--header-height) + 24px)",
    ...shorthands.border("1px", "solid", "var(--line-warm)"),
    ...shorthands.borderRadius("18px"),
    ...shorthands.padding("16px", "10px"),
    backgroundColor: "#ffffff",
    "@media (max-width: 960px)": { position: "static" },
  },
  tocTitle: { display: "block", ...shorthands.padding("0", "10px", "8px"), fontSize: "12px", fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase", color: "var(--leaf-700)" },
  tocList: { listStyleType: "none", ...shorthands.margin("0"), ...shorthands.padding("0") },
  tocLink: {
    display: "block",
    ...shorthands.padding("7px", "10px"),
    ...shorthands.borderRadius("10px"),
    fontSize: "14px",
    color: "var(--ink-body)",
    textDecoration: "none",
    ":hover": { backgroundColor: "var(--sun-50)", color: "var(--blue-950)" },
    ":focus-visible": { outline: "3px solid var(--blue-500)" },
  },
  body: { maxWidth: "760px", minWidth: 0 },
  title: {
    fontSize: "32px",
    fontWeight: "600",
    color: tokens.colorBrandForeground1,
    marginBottom: "24px",
    display: "block",
  },
  subtitle: {
    fontSize: "14px",
    color: tokens.colorNeutralForeground2,
    marginBottom: "20px",
  },
  section: {
    ...shorthands.padding("28px", "0"),
    borderBottom: "1px solid var(--line-warm)",
    scrollMarginTop: "24px",
  },
  sectionTitle: {
    display: "block",
    fontFamily: "var(--font-serif)",
    fontSize: "26px",
    fontWeight: 600,
    letterSpacing: "-0.01em",
    color: "var(--blue-950)",
    ...shorthands.margin("4px", "0", "12px"),
  },
  sectionNumber: {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    color: "var(--leaf-700)",
  },
  paragraph: {
    display: "block",
    fontSize: "15.5px",
    lineHeight: "1.7",
    color: "var(--ink-body)",
    marginBottom: "12px",
  },
  list: {
    marginLeft: "20px",
    marginBottom: "12px",
  },
  listItem: {
    fontSize: "15.5px",
    lineHeight: "1.7",
    color: "var(--ink-body)",
    marginBottom: "8px",
  },
  bold: {
    fontWeight: "600",
  },
  contactInfo: {
    backgroundColor: tokens.colorNeutralBackground2,
    ...shorthands.padding("16px"),
    ...shorthands.borderRadius("8px"),
    marginBottom: "16px",
  },
  link: {
    color: tokens.colorBrandForeground1,
    textDecoration: "none",
    "&:hover": {
      textDecoration: "underline",
    },
  },
  blockDisplay: {
    display: "block",
  },
  subsectionTitle: {
    fontSize: "16px",
    marginTop: "0px",
    marginBottom: "16px",
    display: "block",
  },
  subsectionParagraph: {
    marginTop: "12px",
    display: "block",
  },
  subsectionTitleWithMargin: {
    fontSize: "16px",
    marginTop: "16px",
    marginBottom: "16px",
    display: "block",
  },
  subtitleSpacing: {
    marginBottom: "30px",
    display: "block",
  },
  marginTopWrapper: {
    marginTop: "12px",
  },
});

function PrivacyPage() {
  const { t } = useTranslation();
  const styles = useStyles();

  return (
    <PageWrapper hero={{ eyebrow: t('footer.privacyPolicy'), title: t('footer.privacyPolicy'), lede: t('footer.privacyLede') }}>
      <div className={styles.container}>
        <nav className={styles.toc} aria-labelledby="privacy-toc">
          <span id="privacy-toc" className={styles.tocTitle}>{t('footer.onThisPage')}</span>
          <ol className={styles.tocList}>
            {SECTIONS.map((section) => (
              <li key={section.id}><a className={styles.tocLink} href={`#${section.id}`}>{section.title}</a></li>
            ))}
          </ol>
        </nav>
        <div className={styles.body}>

        {/* Section 1 */}
        <section className={styles.section} id="privacy-1" aria-labelledby="privacy-1-title">
          <span className={styles.sectionNumber} aria-hidden="true">01</span>
          <h2 id="privacy-1-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Introduction</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              Welcome to the National Association of African Catholics in the
              United States (NAACUS) website. We are committed to protecting
              your privacy and ensuring you have a positive experience on our
              site. This Privacy Policy explains how we collect, use, disclose,
              and safeguard your information when you visit our website and
              interact with our services.
            </Text>
            <Text className={styles.paragraph}>
              Please read this Privacy Policy carefully. If you do not agree
              with our policies and practices, please do not use our website.
            </Text>
          </div>
        </section>

        {/* Section 2 */}
        <section className={styles.section} id="privacy-2" aria-labelledby="privacy-2-title">
          <span className={styles.sectionNumber} aria-hidden="true">02</span>
          <h2 id="privacy-2-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Information we collect</h2>
          <div style={{ marginTop: "12px" }}>
            <Text
              className={`${styles.sectionTitle} ${styles.subsectionTitle}`}
            >
              2.1. Information You Provide Directly
            </Text>
            <Text
              className={`${styles.paragraph} ${styles.subsectionParagraph}`}
              style={{ marginTop: "16px", display: "block" }}
            >
              We collect information you voluntarily provide to us, including:
            </Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                <span className={styles.bold}>Membership Applications:</span>{" "}
                Name, email address, phone number, address, parish information,
                date of birth, occupation, languages spoken, emergency contact
                information, and membership preferences
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Volunteer Applications:</span>{" "}
                Name, email address, phone number, address, professional skills,
                previous experience, areas of interest, availability, emergency
                contact information, and consent to background checks
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Contact Forms:</span> Name, email
                address, phone number, message content, and subject matter
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Newsletter Subscriptions:</span>{" "}
                Email address, optional first name, language, how often you want
                our emails, which topics you chose (such as conference updates),
                and when you subscribed and confirmed. We use it only to send what
                you chose, and keep it in NAACUS’s Microsoft 365
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Donation Information:</span> Name,
                email, phone, address, and payment information (processed
                securely through third-party payment providers)
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Event Registration:</span> Name,
                email, phone, dietary restrictions, and event preferences
              </div>
            </div>

            <Text
              className={`${styles.sectionTitle} ${styles.subsectionTitleWithMargin}`}
            >
              2.2. Information Collected Automatically
            </Text>
            <Text
              className={`${styles.paragraph} ${styles.subsectionParagraph}`}
              style={{ marginTop: "16px", display: "block" }}
            >
              When you visit our website, we automatically collect certain
              information about your device and usage:
            </Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                <span className={styles.bold}>Device Information:</span> Browser
                type, operating system, IP address, device type, and device
                identifiers
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Usage Analytics:</span> Pages
                visited, time spent on pages, links clicked, referring website,
                and navigation patterns
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>
                  Cookies and Similar Technologies:
                </span>{" "}
                We use cookies, web beacons, and similar tracking technologies
                to enhance your experience and collect analytics data
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Location Information:</span>{" "}
                General geographic location based on IP address (not precise
                location)
              </div>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section className={styles.section} id="privacy-3" aria-labelledby="privacy-3-title">
          <span className={styles.sectionNumber} aria-hidden="true">03</span>
          <h2 id="privacy-3-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>How we use your information</h2>
          <div style={{ marginTop: "12px" }}>
            <Text
              className={styles.paragraph}
              style={{ marginTop: "16px", display: "block" }}
            >
              We use the information we collect for the following purposes:
            </Text>
            <Text
              className={`${styles.sectionTitle} ${styles.subsectionTitleWithMargin}`}
            >
              3.1. Service Delivery
            </Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                Processing membership and volunteer applications
              </div>
              <div className={styles.listItem}>
                Managing event registrations and communications
              </div>
              <div className={styles.listItem}>
                Handling donations and payments
              </div>
              <div className={styles.listItem}>
                Providing customer support through our chatbot and contact forms
              </div>
              <div className={styles.listItem}>
                Delivering newsletters and communications you've subscribed to
              </div>
            </div>

            <Text
              className={`${styles.sectionTitle} ${styles.subsectionTitleWithMargin}`}
            >
              3.2. Analytics and Improvement
            </Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                Analyzing website usage patterns and user behavior
              </div>
              <div className={styles.listItem}>
                Identifying technical issues and improving website performance
              </div>
              <div className={styles.listItem}>
                Understanding user preferences and optimizing user experience
              </div>
            </div>

            <Text
              id="privacy-photos"
              className={`${styles.sectionTitle} ${styles.subsectionTitleWithMargin}`}
            >
              3.3. Photos and Video at NAACUS Events
            </Text>
            <Text
              className={`${styles.paragraph} ${styles.subsectionParagraph}`}
              style={{ marginTop: "16px", display: "block" }}
            >
              NAACUS takes photos and videos at its conferences and events, and
              may stream Masses and main sessions live on YouTube. We use them
              for NAACUS purposes: our website, social media, YouTube channel,
              newsletters and printed materials. Registration and the signs at
              the event explain this; by taking part, you agree to appear in
              them.
            </Text>
            <Text
              className={`${styles.paragraph} ${styles.subsectionParagraph}`}
              style={{ marginTop: "16px", display: "block" }}
            >
              We avoid close-ups of children with their names and never tag
              them. We can’t edit group photos, videos or live streams.
            </Text>
            <Text
              className={`${styles.paragraph} ${styles.subsectionParagraph}`}
              style={{ marginTop: "16px", display: "block" }}
            >
              If you’re the main subject of a photo on naacus.org or our social
              media and would like it removed, write to{" "}
              <a href="mailto:info@naacus.org">info@naacus.org</a>. We’ll review
              each request; material already printed can’t be recalled.
            </Text>
          </div>
        </section>

        {/* Section 4 */}
        <section className={styles.section} id="privacy-4" aria-labelledby="privacy-4-title">
          <span className={styles.sectionNumber} aria-hidden="true">04</span>
          <h2 id="privacy-4-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Sharing your information</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              We do not sell, trade, or rent your personal information to third
              parties. However, we may share your information with trusted
              service providers who assist us in operating our website,
              including payment processors, email service providers, cloud
              hosting providers, and analytics services. These service providers
              are contractually obligated to maintain the confidentiality of
              your information.
            </Text>
          </div>
        </section>

        {/* Section 5 */}
        <section className={styles.section} id="privacy-5" aria-labelledby="privacy-5-title">
          <span className={styles.sectionNumber} aria-hidden="true">05</span>
          <h2 id="privacy-5-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Cookies and tracking technologies</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              We use cookies to enhance your experience and collect analytics
              data. When you first visit our website, you will be presented with
              a cookie consent banner. By continuing to use the site or clicking
              "Accept," you consent to our use of cookies. You can manage your
              cookie preferences in your browser settings.
            </Text>
          </div>
        </section>

        {/* Section 6 */}
        <section className={styles.section} id="privacy-6" aria-labelledby="privacy-6-title">
          <span className={styles.sectionNumber} aria-hidden="true">06</span>
          <h2 id="privacy-6-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Data security</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              We take the security of your personal information seriously and
              implement reasonable measures to protect it, including:
            </Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                <span className={styles.bold}>Encryption:</span> Sensitive
                information is encrypted during transmission using SSL/TLS
                technology
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Secure Storage:</span> Data is
                stored on secure, access-controlled servers
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Access Controls:</span> Only
                authorized personnel have access to personal information
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Industry Standards:</span> We
                follow industry best practices for data protection
              </div>
            </div>
            <Text className={styles.paragraph}>
              However, no method of transmission over the internet is 100%
              secure. While we strive to protect your information, we cannot
              guarantee absolute security.
            </Text>
          </div>
        </section>

        {/* Section 7 */}
        <section className={styles.section} id="privacy-7" aria-labelledby="privacy-7-title">
          <span className={styles.sectionNumber} aria-hidden="true">07</span>
          <h2 id="privacy-7-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Data retention</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              We retain your personal information for as long as necessary to
              fulfill the purposes outlined in this Privacy Policy:
            </Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                <span className={styles.bold}>Membership Information:</span>{" "}
                Retained for the duration of membership and for 3 years
                thereafter
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Volunteer Information:</span>{" "}
                Retained for 2 years after the volunteer relationship ends
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Donation Records:</span> Retained
                for 7 years for tax and audit purposes
              </div>
              <div className={styles.listItem}>
                <span className={styles.bold}>Website Analytics:</span> Retained
                for 26 months
              </div>
            </div>
          </div>
        </section>

        {/* Section 8 */}
        <section className={styles.section} id="privacy-8" aria-labelledby="privacy-8-title">
          <span className={styles.sectionNumber} aria-hidden="true">08</span>
          <h2 id="privacy-8-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Your privacy rights</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>You have the right to:</Text>
            <div className={styles.list}>
              <div className={styles.listItem}>
                Access the personal information we hold about you
              </div>
              <div className={styles.listItem}>
                Request correction of inaccurate information
              </div>
              <div className={styles.listItem}>
                Request deletion of your information (subject to legal
                obligations)
              </div>
              <div className={styles.listItem}>
                Request a copy of your information in a portable format
              </div>
              <div className={styles.listItem}>
                Unsubscribe from newsletters and announcements at any time, with
                the link at the bottom of every email
              </div>
              <div className={styles.listItem}>
                Disable cookies in your browser settings
              </div>
            </div>
          </div>
        </section>

        {/* Section 9 */}
        <section className={styles.section} id="privacy-9" aria-labelledby="privacy-9-title">
          <span className={styles.sectionNumber} aria-hidden="true">09</span>
          <h2 id="privacy-9-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Children’s privacy</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              Our website is not directed to individuals under the age of 13. We
              do not knowingly collect personal information from children under
              13. If we become aware that we have collected information from a
              child under 13 without parental consent, we will delete such
              information promptly.
            </Text>
          </div>
        </section>

        {/* Section 10 */}
        <section className={styles.section} id="privacy-10" aria-labelledby="privacy-10-title">
          <span className={styles.sectionNumber} aria-hidden="true">10</span>
          <h2 id="privacy-10-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Contact information</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              If you have questions about this Privacy Policy or wish to
              exercise your privacy rights, please contact us:
            </Text>
            <div className={styles.contactInfo}>
              <div style={{ display: "block", marginBottom: "12px" }}>
                <Text className={`${styles.paragraph} ${styles.blockDisplay}`}>
                  <span className={styles.bold}>
                    NAACUS (National Association of African Catholics in the
                    United States)
                  </span>
                </Text>
              </div>
              <div style={{ display: "block", marginBottom: "12px" }}>
                <Text className={`${styles.paragraph} ${styles.blockDisplay}`}>
                  📧 Email:{" "}
                  <a href="mailto:info@naacus.org" className={styles.link}>
                    info@naacus.org
                  </a>
                </Text>
              </div>
              <div style={{ display: "block" }}>
                <Text className={`${styles.paragraph} ${styles.blockDisplay}`}>
                  🕐 Response Time: We will respond to your requests within 30
                  days of receipt.
                </Text>
              </div>
            </div>
          </div>
        </section>

        {/* Section 11 */}
        <section className={styles.section} id="privacy-11" aria-labelledby="privacy-11-title">
          <span className={styles.sectionNumber} aria-hidden="true">11</span>
          <h2 id="privacy-11-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>California privacy rights (CCPA)</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              If you are a California resident, you have additional rights under
              the California Consumer Privacy Act (CCPA), including the right to
              know what personal information is collected, the right to delete
              personal information, and the right to opt-out of the sale or
              sharing of your personal information. To exercise these rights,
              please contact us using the information above.
            </Text>
          </div>
        </section>

        {/* Section 12 */}
        <section className={styles.section} id="privacy-12" aria-labelledby="privacy-12-title">
          <span className={styles.sectionNumber} aria-hidden="true">12</span>
          <h2 id="privacy-12-title" className={`kit-label kit-serif ${styles.sectionTitle}`}>Policy changes</h2>
          <div style={{ marginTop: "12px" }}>
            <Text className={styles.paragraph}>
              We may update this Privacy Policy from time to time to reflect
              changes in our practices, technology, or legal requirements. We
              will notify you of any material changes by posting the updated
              policy on our website and updating the "Last Updated" date. Your
              continued use of our website after any changes constitutes your
              acceptance of the updated Privacy Policy.
            </Text>
          </div>
        </section>

        {/* Footer */}
        <div
          className={styles.section}
          style={{
            marginTop: "48px",
            textAlign: "center",
            borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
            paddingTop: "32px",
          }}
        >
          <Text className={styles.paragraph}>
            <span className={styles.bold}>
              Thank you for your trust in NAACUS. We are committed to respecting
              your privacy and serving the African Catholic community with
              integrity.
            </span>
          </Text>
        </div>
        </div>
      </div>
    </PageWrapper>
  );
}

export default PrivacyPage;
