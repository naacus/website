/**
 * Centralized Theme Configuration with Fluent UI Tokens
 * All colors, sizes, and styles are defined here and accessible via Fluent tokens
 */

import { createLightTheme } from '@fluentui/react-components';

// Color Palette — anchored to the NAACUS logo (sampled from public/images/naacus-logo.jpg)
//   Globe royal blue  #0047B9 → brand blue (buttons, links, active states)
//   Ring lettering    #3E4192 → indigo (logotype, secondary emphasis)
//   Africa / wordmark #AAD047 / #96C94A → leaf green (rules, bullets, underlines)
//   Sunburst          #FFF687 → sun yellow (highlight on blue: gold-style buttons, eyebrows)
//   IHS monogram      #7E8100 → olive (icons on sun tint; darkened for contrast)
export const colors = {
  primary: {
    darkest: '#041A47',      // Deep globe blue — footer, emphasis band, hero overlay
    dark: '#003A99',         // Hover / pressed blue, CTA panels
    main: '#0047B9',         // ★ Logo globe blue — primary buttons, links (8.1:1 with white)
    light: '#2E6AD1',        // Focus ring, gradient highlight
  },

  indigo: {
    main: '#3E4192',         // ★ Logo ring lettering — header logotype, partner names
  },

  leaf: {
    main: '#96C94A',         // ★ Logo wordmark green — decorative rules, bullets, underlines, quote marks
    bright: '#AAD047',       // ★ Logo Africa green — decorative on dark blue
    text: '#4B7413',         // Text-safe leaf green — eyebrows/labels on light grounds (5.3:1 on ivory)
    light: '#F2F7E8',        // Leaf tint — section band, green icon tile
  },

  sun: {
    main: '#FFF687',         // ★ Logo sunburst — highlight button/eyebrow on blue (15:1 with deep blue)
    light: '#FFFBD1',        // Sun tint — hover, sun icon tile, image frame
    olive: '#6B6D00',        // IHS olive (logo #7E8100) darkened to 5.2:1 for icons/text on sun tint
  },

  // Backward-compatible aliases (pre-logo palette names). Prefer leaf/sun in new code.
  gold: {
    main: '#96C94A',
    deep: '#4B7413',
    soft: '#FFF687',
    light: '#FFFBD1',
  },

  green: {
    bright: '#AAD047',
    main: '#4B7413',
    light: '#F2F7E8',
    muted: '#3F6210',
  },

  accent: {
    beige: '#FFF687',
  },

  ink: {
    strong: '#121A36',       // Headings (blue-black)
    body: '#2E3450',         // Body copy
    muted: '#5B6078',        // Secondary copy (AA on ivory and leaf tint)
  },

  surface: {
    white: '#FFFFFF',
    ivory: '#FAFAF3',        // Faint sun-white alternate section
    sand: '#F2F7E8',         // Leaf tint band (kept as "sand" for compatibility)
    leaf: '#F2F7E8',
    mist: '#EAF1FC',         // Globe-blue tint
    paper: '#FAF7EF',        // Warm page-hero ground (revamp)
    lineWarm: '#E6E1D3',     // Hairlines on paper (revamp)
    lineControl: '#85899F',  // Form-control borders, 3.2:1 on paper (revamp)
    line: '#E3E6DC',         // Hairlines on warm/leaf surfaces
    lineCool: '#DFE6F2',     // Hairlines on white/mist
  },

  neutral: {
    white: '#ffffff',
    offWhite: '#FAFAF3',
    lightGray: '#F2F7E8',
    lightGray2: '#F1F3F7',
    mediumGray: '#5B6078',
    darkGray: '#121A36',
    border: '#E3E6DC',
    disabled: '#9AA0AE',
  },

  background: {
    default: '#ffffff',
    light: '#FAFAF3',
    lightGreen: '#F2F7E8',
    lightBlue: '#EAF1FC',
    accentLight: 'rgba(150, 201, 74, 0.12)',
    accentDarkLight: 'rgba(0, 71, 185, 0.08)',
    overlay: 'rgba(4, 26, 71, 0.55)',
  },

  status: {
    error: '#B42318',
    success: '#1E7B34',
  },

  button: {
    primary: '#0047B9',
    primaryHover: '#003A99',
    text: '#ffffff',
  },

  ui: {
    chatPrimary: '#0047B9',
    analyticsDark: '#041A47',
    footerBg: '#041A47',
  },

  overlay: {
    lightOverlay: 'rgba(255, 255, 255, 0.95)',
    darkOverlay: 'rgba(4, 26, 71, 0.55)',
    cardShadow: 'rgba(18, 26, 54, 0.06)',
    cardShadowHover: 'rgba(18, 26, 54, 0.12)',
    accentOverlay: 'rgba(0, 71, 185, 0.08)',
    successOverlay: 'rgba(30, 123, 52, 0.1)',
    errorOverlay: 'rgba(180, 35, 24, 0.1)',
    warningOverlay: 'rgba(255, 246, 135, 0.3)',
  },
};

// Font stacks (self-hosted via @fontsource-variable, imported in index.js)
export const fonts = {
  sans: "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  serif: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, 'Times New Roman', serif",
};

// Typography Sizes
export const typography = {
  fontSize: {
    xs: '11px',
    sm: '12px',
    base: '14px',
    md: '15px',
    lg: '16px',
    xl: '20px',
    '2xl': '24px',
    '3xl': '28px',
    '3.5xl': '3.5rem',
    // Additional sizes
    '0.8rem': '0.8rem',
    '0.85rem': '0.85rem',
    '0.875rem': '0.875rem',
    '0.9rem': '0.9rem',
    '0.95rem': '0.95rem',
    '1rem': '1rem',
    '1.05rem': '1.05rem',
    '1.1rem': '1.1rem',
    '1.125rem': '1.125rem',
    '1.2rem': '1.2rem',
    '1.25rem': '1.25rem',
    '1.3rem': '1.3rem',
    '1.5rem': '1.5rem',
    '1.75rem': '1.75rem',
    '2rem': '2rem',
    '2.2rem': '2.2rem',
    '2.5rem': '2.5rem',
    '2.75rem': '2.75rem',
    '3rem': '3rem',
    '4rem': '4rem',
  },
  
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
};

// Spacing
export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '20px',
  '2xl': '24px',
  '3xl': '32px',
  '4xl': '40px',
  '5xl': '50px',
  '6xl': '60px',
  '7xl': '64px',
};

// Component-Specific Spacing
export const componentSpacing = {
  section: {
    paddingDesktop: '50px 20px',
    paddingMobile: '40px 0',
  },
  card: {
    padding: '40px 32px',
    gap: '30px',
  },
  button: {
    paddingDesktop: '14px 28px',
    paddingMobile: '12px',
    minSizeDesktop: 'fit-content',
    minSizeMobile: '52px',
  },
};

// Component-Specific Positioning
export const componentPositioning = {
  backToTop: {
    bottom: '150px',
    right: '16px',
    zIndex: 1200,
    bottomMobile: '150px',
  },
  chatWidget: {
    right: '16px',
    bottom: '12px',
    zIndex: 1300,
  },
};

// Component-Specific Chat Widget Styles
export const componentChat = {
  colors: {
    primary: '#0047B9',
    avatarBg: '#ffffff',
    panelBg: '#ffffff',
    textBg: '#000000',
    botBubbleBg: '#e6f2fb',
    botBubbleText: '#0f2940',
    userBubbleBg: '#dff6dd',
    userBubbleText: '#06310e',
    panelInputBg: '#f8f8f8',
    relatedBg: '#e0e0e0',
  },
  sizes: {
    teaserCardWidth: '300px',
    teaserCardWidthMobile: 'auto',
    panelWidth: '380px',
    panelHeight: '520px',
    avatarSize: '52px',
    avatarInnerSize: '42px',
    avatarBadgeSize: '20px',
  },
  spacing: {
    containerGap: '12px',
    teaserCardGap: '10px',
    teaserCardPadding: '12px 16px',
    teaserCardPaddingMobile: '12px',
    messageInputGap: '10px',
    messageInputPadding: '14px 16px',
  },
  shadows: {
    teaser: '0 8px 20px rgba(0,0,0,0.18)',
    panel: '0 16px 48px rgba(0,0,0,0.2)',
    input: '0 2px 8px rgba(0,0,0,0.2)',
  },
  borderRadius: {
    teaser: '16px',
    panel: '16px',
    bubble: '12px',
    input: '8px',
    badge: '50%',
  },
};

// Border Radius
export const borderRadius = {
  xs: '4px',      // focus outlines on text links
  sm: '8px',      // nav items, menu items, inputs
  md: '12px',     // menus, large controls, code blocks
  lg: '14px',     // IconTile, fact tiles
  card: '16px',   // cards, featured imagery
  xl: '20px',
  panel: '24px',  // CTA panels
  pill: '999px',  // buttons, chips
  full: '50%',
};

// Shadows — soft, navy-tinted, never harsh
export const shadows = {
  sm: '0 1px 2px rgba(18, 26, 54, 0.06), 0 1px 3px rgba(18, 26, 54, 0.04)',
  md: '0 4px 12px rgba(18, 26, 54, 0.08)',
  lg: '0 24px 48px -12px rgba(4, 26, 71, 0.25)',
  hover: '0 12px 28px -8px rgba(0, 58, 153, 0.22)',
  card: '0 1px 2px rgba(18, 26, 54, 0.05), 0 2px 8px rgba(18, 26, 54, 0.04)',
  cardHover: '0 16px 32px -12px rgba(0, 58, 153, 0.20)',
};

// Gradients
export const gradients = {
  primaryHero: 'linear-gradient(160deg, #041A47 0%, #003A99 55%, #0047B9 100%)',
  primaryHero2: 'linear-gradient(135deg, #041A47 0%, #003A99 60%, #2E6AD1 100%)',
  buttonGradient: 'linear-gradient(135deg, #0047B9 0%, #003A99 100%)',
  greenAccent: 'linear-gradient(135deg, #4B7413 0%, #96C94A 100%)',
  leafRule: 'linear-gradient(90deg, #96C94A 0%, #AAD047 50%, #96C94A 100%)',
};

// Fluent UI brand ramp (10 = darkest … 160 = lightest) built around the logo blue #0047B9.
export const brandRamp = {
  10: '#020A1F',
  20: '#041433',
  30: '#041A47',
  40: '#05225C',
  50: '#052A70',
  60: '#043184',
  70: '#003A99',
  80: '#0047B9',
  90: '#1E5CC4',
  100: '#3A71CE',
  110: '#5585D7',
  120: '#6F99DF',
  130: '#8AADE7',
  140: '#A6C1EE',
  150: '#C3D6F5',
  160: '#E1EBFA',
};

// Site-wide Fluent theme: logo blue, Inter, softer radii.
export const customTheme = {
  ...createLightTheme(brandRamp),
  fontFamilyBase: fonts.sans,
  borderRadiusMedium: '8px',
  borderRadiusLarge: '12px',
  borderRadiusXLarge: '16px',
  colorNeutralForeground1: colors.ink.strong,
  colorNeutralForeground2: colors.ink.muted,
  colorNeutralForeground3: colors.ink.muted,
  colorNeutralStroke1: '#CFD7E6',
  colorNeutralStroke2: colors.surface.lineCool,
  colorBrandBackground: colors.primary.main,
  colorBrandBackgroundHover: colors.primary.dark,
  colorBrandBackgroundPressed: colors.primary.darkest,
  colorCompoundBrandBackground: colors.primary.main,
  colorCompoundBrandStroke: colors.primary.main,
};

// Export as a single theme tokens object - all styles should be accessed through this
export const themeTokens = {
  colors,
  fonts,
  typography,
  spacing,
  componentSpacing,
  componentPositioning,
  componentChat,
  borderRadius,
  shadows,
  gradients,
};

// Hook to get theme values - use this in components instead of importing colors/typography/spacing directly
export const useThemeTokens = () => {
  return themeTokens;
};

export default customTheme;

