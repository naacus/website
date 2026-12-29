import { useEffect, useState } from 'react';
import { getOpenRegistrationUrl } from '../data/convention2027';

// THE registration switch: ShowRegisterButton in the committee's Registration settings list
// (SharePoint), read through GET /api/website/status. The server says yes only when the row is
// Yes AND today is between the open and close dates. Asked once per page load and shared by
// every component; anything but a clear yes (no API, an error, a prerendered page) keeps
// "Save the date" and "Get updates".

let answer = null; // true or false once known
let pending = null;
const listeners = new Set();

function askServer() {
  if (pending) return pending;
  pending = Promise.resolve()
    .then(() => fetch('/api/website/status', { headers: { Accept: 'application/json' } }))
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => body?.registerButton === true)
    .catch(() => false)
    .then((open) => {
      answer = open;
      listeners.forEach((listener) => listener(open));
      return open;
    });
  return pending;
}

/** The registration link while the switch is on, otherwise null. */
export default function useRegistrationUrl() {
  const [open, setOpen] = useState(answer === true);
  useEffect(() => {
    if (answer !== null) {
      setOpen(answer);
      return undefined;
    }
    listeners.add(setOpen);
    askServer();
    return () => listeners.delete(setOpen);
  }, []);
  return getOpenRegistrationUrl(undefined, open);
}

/** For tests: forget the answer so the next render asks again. */
export function resetRegistrationSwitch() {
  answer = null;
  pending = null;
  listeners.clear();
}
