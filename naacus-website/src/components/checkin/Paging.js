import React, { useEffect, useRef, useState } from 'react';
import { makeStyles, mergeClasses, shorthands } from '@fluentui/react-components';

// Search and pages for the check-in app's tables: the same page bar as every table's footer, at
// every width: Previous and Next arrows, page numbers on wider screens, "(2) of 6" on a phone.

export const PER_PAGE_CHOICES = [25, 50, 100];

// Where the page bar sticks: the bottom of the screen, or just above the phone's bottom tabs.
const PHONE_TABS = 'calc(65px + env(safe-area-inset-bottom))';

const useStyles = makeStyles({
  // The table's footer (approved mockup "Check-in · pagination design"): it stays at the bottom of
  // the screen while the rows scroll, with a soft shadow once rows pass under it.
  pager: {
    position: 'sticky', bottom: 0, zIndex: 2, backgroundColor: '#ffffff',
    // Always one slim row: with many pages the numbers fold into "…" (see pageList) instead of wrapping.
    display: 'flex', flexWrap: 'nowrap', alignItems: 'center', ...shorthands.gap('8px', '16px'),
    ...shorthands.padding('6px', '12px'), ...shorthands.borderTop('1px', 'solid', 'var(--line)'),
    fontSize: '13px', color: 'var(--ink-muted)', transitionProperty: 'box-shadow', transitionDuration: '150ms',
    '@media (max-width: 760px)': { bottom: PHONE_TABS },
    '@media (max-width: 640px)': { flexWrap: 'nowrap', ...shorthands.padding('4px', '8px', '4px', '12px'), ...shorthands.gap('8px') },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0.01ms' },
  },
  stuck: { boxShadow: '0 -4px 12px rgba(0, 0, 0, 0.08)' },
  standalone: { ...shorthands.border('1px', 'solid', 'var(--line)'), ...shorthands.borderRadius('14px'), ...shorthands.margin('12px', '0', '0') },
  sentinel: { height: '1px', ...shorthands.margin('-1px', '0', '0') },
  sum: {
    fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
    '& b': { color: 'var(--ink-strong)', fontWeight: 600 },
  },
  srOnly: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
  per: {
    display: 'inline-flex', alignItems: 'center', ...shorthands.gap('8px'), whiteSpace: 'nowrap',
    '@media (max-width: 640px)': { display: 'none' },
  },
  // Rows per page: a light, borderless choice ("25 ▾"), not a boxed field.
  select: {
    height: '28px', ...shorthands.padding('0', '2px', '0', '6px'), ...shorthands.borderRadius('6px'),
    ...shorthands.border('1px', 'solid', 'transparent'), backgroundColor: 'transparent', color: 'var(--ink-strong)', fontWeight: 600, fontSize: '13px', cursor: 'pointer',
    ':hover': { backgroundColor: '#f3f2f1' },
    ':focus-visible': { outlineWidth: '2px', outlineStyle: 'solid', outlineColor: 'var(--blue-700)', outlineOffset: '2px' },
  },
  nav: {
    marginLeft: 'auto', display: 'flex', alignItems: 'center', flexShrink: 0, ...shorthands.gap('2px'),
  },
  // Approved design "A · Minimal circles": borderless numbers, the current page a navy circle,
  // arrows as icons only.
  page: {
    height: '32px', width: '32px', minWidth: '32px', boxSizing: 'border-box', ...shorthands.padding('0'), ...shorthands.border('0'),
    ...shorthands.borderRadius('50%'), backgroundColor: 'transparent', color: 'var(--ink-body)', fontWeight: 500, fontSize: '13px',
    fontVariantNumeric: 'tabular-nums', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    transitionProperty: 'background-color', transitionDuration: '120ms',
    ':hover': { backgroundColor: '#f3f2f1' },
    ':focus-visible': { outlineWidth: '2px', outlineStyle: 'solid', outlineColor: 'var(--blue-700)', outlineOffset: '2px' },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0.01ms' },
  },
  current: {
    backgroundColor: 'var(--blue-950)', color: '#ffffff', fontWeight: 600,
    ':hover': { backgroundColor: 'var(--blue-950)' },
  },
  arrow: {
    color: 'var(--ink-strong)',
    '& svg': { width: '18px', height: '18px', flexShrink: 0 },
    // Still a 44px target for a finger, drawn 32px: the extra is invisible padding.
    '@media (max-width: 640px)': { position: 'relative', '::after': { content: '""', position: 'absolute', inset: '-6px' } },
  },
  arrowOff: {
    color: '#c8c6c4', cursor: 'default',
    ':hover': { backgroundColor: 'transparent' },
  },
  number: { '@media (max-width: 640px)': { display: 'none' } },
  dots: { minWidth: '22px', textAlign: 'center', color: '#8a8886', '@media (max-width: 640px)': { display: 'none' } },
  // A phone shows the current page and the count between the arrows: (3) of 6.
  phonePage: {
    display: 'none', alignItems: 'center', ...shorthands.gap('6px'), ...shorthands.padding('0', '4px'), whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums',
    '@media (max-width: 640px)': { display: 'inline-flex' },
  },
  phoneCurrent: {
    width: '32px', height: '32px', ...shorthands.borderRadius('50%'), backgroundColor: 'var(--blue-950)', color: '#ffffff', fontWeight: 600,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  },
  mark: { backgroundColor: '#fff3a3', color: 'inherit', ...shorthands.padding('0', '1px'), ...shorthands.borderRadius('2px') },
});

const Chevron = ({ d }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/** True while the page bar is pinned to the screen with rows under it (its end not yet reached). */
function useStuck(phoneQuery = '(max-width: 760px)') {
  const ref = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const phone = window.matchMedia?.(phoneQuery).matches;
    // The 1px line right after the bar: out of sight below the bar's resting place = rows still under it.
    const watch = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top > 0), { rootMargin: `0px 0px -${phone ? 66 : 1}px 0px` });
    watch.observe(el);
    return () => watch.disconnect();
  }, [phoneQuery]);
  return [ref, stuck];
}

/**
 * Page state for one table. A new `resetKey` (search, filter) starts again from page 1; anything
 * else (ticking someone) keeps the place.
 */
export function usePaging(resetKey) {
  const [perPage, setPerPageState] = useState(PER_PAGE_CHOICES[0]);
  const [state, setState] = useState({ key: resetKey, page: 1 });
  // A new search or filter goes back to page 1 for good: clearing it again doesn't bring back the
  // page shown before (a state update during render, React's pattern for state from props).
  if (state.key !== resetKey) setState({ key: resetKey, page: 1 });
  const current = state.key === resetKey ? state : { key: resetKey, page: 1 };
  return {
    perPage,
    setPerPage: (n) => { setPerPageState(n); setState({ key: resetKey, page: 1 }); },
    setPage: (page) => setState({ key: resetKey, page }),
    /** The rows of the current page. */
    view(list) {
      const total = list.length;
      const pages = Math.max(1, Math.ceil(total / perPage));
      const page = Math.min(current.page, pages);
      const from = (page - 1) * perPage;
      const to = Math.min(total, page * perPage);
      return { rows: list.slice(from, to), total, page, pages, from: total ? from + 1 : 0, to };
    },
  };
}

/** Page buttons to show: first, last, and the pages around the current one; '…' for the gaps. */
export function pageList(page, pages, slots = 7) {
  if (pages <= slots) return Array.from({ length: pages }, (_, i) => i + 1);
  // slots 7: 1 … 4 5 6 … 12; slots 5 (narrow bar): 1 … 5 … 12.
  const near = slots >= 7 ? 1 : 0;
  const edge = slots >= 7 ? 4 : 3;
  const keep = new Set([1, pages]);
  for (let d = -near; d <= near; d += 1) keep.add(page + d);
  if (page <= edge - 1) for (let p = 2; p <= edge; p += 1) keep.add(p);
  if (page >= pages - edge + 2) for (let p = pages - edge + 1; p < pages; p += 1) keep.add(p);
  const out = [];
  [...keep].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b).forEach((p) => {
    if (out.length && p - out[out.length - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

const foldChar = (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The text with each match of the search marked (accents and case ignored). */
export function Highlight({ text, query }) {
  const styles = useStyles();
  const value = String(text ?? '');
  const q = [...String(query || '').trim()].map(foldChar).join('');
  if (!q || !value) return value;
  // Fold one character at a time, so positions in the folded text map back to the original:
  // owner[i] is the original character that folded position i came from.
  const chars = [...value];
  const owner = [];
  // One entry per UTF-16 unit, the same units indexOf() counts (an emoji is two).
  chars.forEach((c, i) => { for (let n = foldChar(c).length; n > 0; n -= 1) owner.push(i); });
  const flat = chars.map(foldChar).join('');
  const parts = [];
  let last = 0;
  for (let at = flat.indexOf(q); at !== -1; at = flat.indexOf(q, at + q.length)) {
    const a = owner[at];
    const b = owner[at + q.length - 1] + 1;
    if (a >= last) {
      if (a > last) parts.push(chars.slice(last, a).join(''));
      parts.push(<mark key={a} className={styles.mark}>{chars.slice(a, b).join('')}</mark>);
      last = b;
    }
  }
  if (!parts.length) return value;
  if (last < chars.length) parts.push(chars.slice(last).join(''));
  // One span, so a flex parent keeps the spaces around the marks.
  return <span>{parts}</span>;
}

/** The table's footer: "26–50 of 148 registrations", rows per page, Previous, page numbers, Next. */
export function Pager({ view, paging, unit, k, label, standalone = false }) {
  const styles = useStyles();
  const [sentinel, stuck] = useStuck();
  const navRef = useRef(null);
  // A narrow bar (Activity's column, a small tablet) shows fewer numbers, so it stays on one line.
  const barRef = useRef(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(() => setNarrow(el.clientWidth < 520));
    watch.observe(el);
    return () => watch.disconnect();
  }, [view.total]);
  const refocus = useRef(false);
  // A page number that had the focus may not be in the new list (1 … 4 5 6 … 12): the focus moves
  // to the new current page, so the arrow keys keep working.
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    navRef.current?.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
  }, [view.page]);
  if (!view.total) return null;
  const go = (p) => {
    if (p < 1 || p > view.pages || p === view.page) return;
    refocus.current = Boolean(document.activeElement?.dataset?.page);
    paging.setPage(p);
    // Back to the top of the page's heading, so the new rows are read from the start.
    document.querySelector('h1')?.scrollIntoView({ block: 'start' });
  };
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(view.page - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(view.page + 1); }
  };
  const first = view.page === 1;
  const last = view.page === view.pages;
  return (
    <>
      <div ref={barRef} className={mergeClasses(styles.pager, stuck && styles.stuck, standalone && styles.standalone)}>
        {/* Numbers only (approved): "1–25 of 150" and "25 ▾"; the words stay for screen readers. */}
        <span className={styles.sum} aria-live="polite">
          <b>{k('paging.range', { from: view.from, to: view.to })}</b> {k('paging.of')} <b>{view.total}</b>
          <span className={styles.srOnly}> {k(`paging.units.${unit}`, { count: view.total })}</span>
        </span>
        <label className={styles.per}>
          <select className={styles.select} aria-label={k('paging.rowsPerPage')} value={paging.perPage} onChange={(e) => paging.setPerPage(Number(e.target.value))}>
            {PER_PAGE_CHOICES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <nav ref={navRef} className={styles.nav} aria-label={label}>
          <button type="button" className={mergeClasses(styles.page, styles.arrow, first && styles.arrowOff)} aria-label={k('paging.previous')} title={k('paging.previous')} aria-disabled={first || undefined} onKeyDown={onKey} onClick={() => go(view.page - 1)}>
            <Chevron d="M12.5 15l-5-5 5-5" />
          </button>
          {pageList(view.page, view.pages, narrow ? 5 : 7).map((p, i) => (p === '…'
            ? <span key={`gap-${i}`} className={styles.dots} aria-hidden="true">…</span>
            : (
              <button key={p} type="button" className={mergeClasses(styles.page, styles.number, p === view.page && styles.current)} aria-label={k('paging.pageOf', { page: p, pages: view.pages })} data-page={p} aria-current={p === view.page ? 'page' : undefined} onKeyDown={onKey} onClick={() => go(p)}>
                {p}
              </button>
            )))}
          <span className={styles.phonePage} aria-hidden="true">
            <span className={styles.phoneCurrent}>{view.page}</span>{k('paging.of')} {view.pages}
          </span>
          <button type="button" className={mergeClasses(styles.page, styles.arrow, last && styles.arrowOff)} aria-label={k('paging.next')} title={k('paging.next')} aria-disabled={last || undefined} onKeyDown={onKey} onClick={() => go(view.page + 1)}>
            <Chevron d="M7.5 5l5 5-5 5" />
          </button>
        </nav>
      </div>
      <div ref={sentinel} className={styles.sentinel} aria-hidden="true" />
    </>
  );
}
