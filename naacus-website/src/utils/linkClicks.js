/**
 * True when the browser should handle a link click itself: a modifier key
 * (open in a new tab or window, download) or a non-primary button.
 * Internal-navigation handlers return early on these so Ctrl/Command-click keeps working.
 */
export const isModifiedClick = (event) =>
  Boolean(
    event &&
      (event.defaultPrevented ||
        (typeof event.button === 'number' && event.button !== 0) ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey),
  );
