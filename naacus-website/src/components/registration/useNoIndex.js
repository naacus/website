import { useEffect } from 'react';

/** Keeps registration pages out of search results (they are reached from the conference page). */
export default function useNoIndex() {
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.setAttribute('name', 'robots');
    tag.setAttribute('content', 'noindex');
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);
}
