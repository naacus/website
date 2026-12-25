import { useEffect, useState } from 'react';
import { loadLeadershipData } from '../utils/staticDataLoader';

const OPEN = /^(open|open position|to be announced|tba)$/i;

/**
 * Ministry titles whose coordinator role the leadership roster lists as open.
 * The roster on /leadership is the reference, so a ministry badge never
 * claims a coordinator the leadership page shows as open.
 */
export default function useOpenCoordinatorRoles() {
  const [openTitles, setOpenTitles] = useState([]);

  useEffect(() => {
    let active = true;
    loadLeadershipData().then((data) => {
      if (!active) return;
      const roles = Array.isArray(data?.ministryCoordinations) ? data.ministryCoordinations : [];
      setOpenTitles(
        roles
          .filter((role) => OPEN.test(String(role?.name || '').trim()))
          .map((role) => String(role.title || '').toLowerCase().replace(/\s+coordinator$/, '').trim())
          .filter(Boolean),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  return openTitles;
}

/** True when the roster lists this ministry's coordinator role as open. */
export const isRoleOpenInRoster = (ministry, openTitles) =>
  Boolean(ministry?.title) && openTitles.includes(ministry.title.toLowerCase().trim());
