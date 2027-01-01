import { useEffect, useState } from 'react';
import { getOpenRegistrationUrl } from '../data/convention2027';

// THE registration switch: ShowRegisterButton in the committee's Registration settings list
// (SharePoint), read through GET /api/website/status. The server says yes only when the row is
// Yes AND the registration form can take an order today. It also says where registration stands
// (soon, open, closed or full) so /2027 can say what is true once it ends. Asked once per page
// load and shared by every component; anything unclear (no API, an error, a prerendered page)
// keeps "Save the date" and "Get updates".

const STATES = ['soon', 'open', 'closed', 'full'];
let answer = null; // 'soon' | 'open' | 'closed' | 'full' once known
let photoNotice = null; // the committee's Photos and video notice { en, fr }, or null
let pending = null;
const listeners = new Set();

function askServer() {
  if (pending) return pending;
  pending = Promise.resolve()
    .then(() => fetch('/api/website/status', { headers: { Accept: 'application/json' } }))
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => {
      photoNotice = body?.photoNotice?.en && body?.photoNotice?.fr ? body.photoNotice : null;
      const open = body?.registerButton === true;
      if (open) return 'open';
      return STATES.includes(body?.registration) && body.registration !== 'open' ? body.registration : 'soon';
    })
    .catch(() => 'soon')
    .then((state) => {
      answer = state;
      listeners.forEach((listener) => listener(state));
      return state;
    });
  return pending;
}

/** Where registration stands: soon (also while unknown), open, closed or full. */
export function useRegistrationState() {
  const [state, setState] = useState(answer || 'soon');
  useEffect(() => {
    if (answer !== null) {
      setState(answer);
      return undefined;
    }
    listeners.add(setState);
    askServer();
    return () => listeners.delete(setState);
  }, []);
  return state;
}

/**
 * The committee's "Photos and video" notice from the same answer (PhotoNotice in Registration
 * settings): { en, fr }, or null while unknown or not filled in (the site's own text is used then).
 */
export function usePhotoNotice() {
  const [notice, setNotice] = useState(answer !== null ? photoNotice : null);
  useEffect(() => {
    if (answer !== null) {
      setNotice(photoNotice);
      return undefined;
    }
    const listener = () => setNotice(photoNotice);
    listeners.add(listener);
    askServer();
    return () => listeners.delete(listener);
  }, []);
  return notice;
}

/** The registration link while the switch is on, otherwise null. */
export default function useRegistrationUrl() {
  return getOpenRegistrationUrl(undefined, useRegistrationState() === 'open');
}

/** For tests: forget the answer so the next render asks again. */
export function resetRegistrationSwitch() {
  answer = null;
  photoNotice = null;
  pending = null;
  listeners.clear();
}
