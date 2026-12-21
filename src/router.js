import { useEffect, useState } from 'react';

// Простая навигация через адрес вида #/dictation/demo-stars
export function useRoute() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const [page = 'home', param, sub] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return { page: page || 'home', param, sub };
}

export function go(path) {
  window.location.hash = '#' + path;
  window.scrollTo(0, 0);
}
