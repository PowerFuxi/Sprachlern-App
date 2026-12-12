import { useEffect, useState } from 'react';

export type Tab = 'today' | 'vocab' | 'grammar' | 'situations' | 'progress';

export interface Route {
  tab: Tab;
  /** z. B. Lektions-ID, Situations-ID oder „session“ */
  sub?: string;
  /** z. B. Modus der Vokabelsitzung */
  param?: string;
}

const TABS: Tab[] = ['today', 'vocab', 'grammar', 'situations', 'progress'];

export function parseHash(hash: string): Route {
  const [tab, sub, param] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return TABS.includes(tab as Tab) ? { tab: tab as Tab, sub: sub || undefined, param: param || undefined } : { tab: 'today' };
}

export function href(r: Route): string {
  return '#/' + [r.tab, r.sub, r.param].filter(Boolean).map((s) => encodeURIComponent(s!)).join('/');
}

export function go(r: Route) {
  window.location.hash = href(r);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
