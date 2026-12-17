import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'zip'; zip: string }
  | { name: 'case'; id: string; section?: string }
  | { name: 'cases' }
  | { name: 'about' }
  | { name: 'confirm'; token: string }
  | { name: 'stop'; token: string }
  | { name: 'not-found' };

/** Hash routes keep the app working on static hosts with no rewrite rules. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts.length === 0) return { name: 'home' };
  const [head, a, b] = parts;
  if (head === 'zip' && a) return { name: 'zip', zip: a };
  if (head === 'case' && a)
    return b ? { name: 'case', id: a, section: b } : { name: 'case', id: a };
  if (head === 'cases' && !a) return { name: 'cases' };
  if (head === 'about' && !a) return { name: 'about' };
  if (head === 'alerts' && a === 'confirm' && b) return { name: 'confirm', token: b };
  if (head === 'alerts' && a === 'stop' && b) return { name: 'stop', token: b };
  return { name: 'not-found' };
}

export function href(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'zip':
      return `#/zip/${encodeURIComponent(route.zip)}`;
    case 'case':
      return `#/case/${encodeURIComponent(route.id)}${route.section ? `/${route.section}` : ''}`;
    case 'cases':
      return '#/cases';
    case 'about':
      return '#/about';
    case 'confirm':
      return `#/alerts/confirm/${encodeURIComponent(route.token)}`;
    case 'stop':
      return `#/alerts/stop/${encodeURIComponent(route.token)}`;
    case 'not-found':
      return '#/';
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route).slice(1);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
