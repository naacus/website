// Where the "Get updates" corner card remembers this browser's answer. Shared by the card and by
// every conference sign-up form, so a sign-up anywhere (the /2027 forms included) stops the card.
export const CARD_KEY = 'naacusUpdatesCard'; // { dismissedAt } or { subscribed: true }

export function markUpdatesSubscribed() {
  try { window.localStorage.setItem(CARD_KEY, JSON.stringify({ subscribed: true })); } catch { /* private mode */ }
}
