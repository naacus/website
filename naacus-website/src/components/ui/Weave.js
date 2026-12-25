import React, { useId } from 'react';

/**
 * The woven band: a strip of triangles in the seal's colours (sunburst, wordmark green and
 * globe blue on deep blue), drawn from African woven cloth. Decorative only.
 * Mirrors NAACUS Design Kit › Weave.
 *
 * height: band height in px (default 12); the pattern scales with it.
 * tone:   'dark' (default) | 'light' (blue and leaf triangles on the paper ground)
 */
export default function Weave({ height = 12, tone = 'dark', className }) {
  const id = `weave-${useId().replace(/:/g, '')}`;
  const light = tone === 'light';
  const scale = Number(height) / 12;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width="100%"
      height={height}
      style={{ display: 'block' }}
    >
      <defs>
        <pattern id={id} width="48" height="12" patternUnits="userSpaceOnUse" patternTransform={`scale(${scale})`}>
          <rect width="48" height="12" fill={light ? '#FAF7EF' : '#041A47'} />
          <path d="M0 12 L6 0 L12 12 Z" fill={light ? '#0047B9' : '#FFF687'} />
          <path d="M12 0 L18 12 L24 0 Z" fill="#96C94A" />
          <path d="M24 12 L30 0 L36 12 Z" fill={light ? '#041A47' : '#FFF687'} />
          <path d="M36 0 L42 12 L48 0 Z" fill={light ? '#96C94A' : '#0047B9'} />
        </pattern>
      </defs>
      <rect width="100%" height={height} fill={`url(#${id})`} />
    </svg>
  );
}
