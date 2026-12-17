import { useEffect, useMemo } from 'react';
import { Footer, Header } from './components/Layout.tsx';
import { createClient, type RatecallClient } from './lib/api.ts';
import { ClientContext } from './lib/client-context.ts';
import { useRoute, type Route } from './lib/router.ts';
import { About } from './pages/About.tsx';
import { AlertAction } from './pages/AlertAction.tsx';
import { CasePage } from './pages/CasePage.tsx';
import { CasesPage } from './pages/CasesPage.tsx';
import { Home } from './pages/Home.tsx';
import { NotFound } from './pages/NotFound.tsx';
import { ZipResults } from './pages/ZipResults.tsx';

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'zip':
      return <ZipResults zip={route.zip} />;
    case 'case':
      return <CasePage id={route.id} {...(route.section ? { section: route.section } : {})} />;
    case 'cases':
      return <CasesPage />;
    case 'about':
      return <About />;
    case 'confirm':
      return <AlertAction action="confirm" token={route.token} />;
    case 'stop':
      return <AlertAction action="stop" token={route.token} />;
    case 'not-found':
      return <NotFound />;
  }
}

export function App({ client: provided }: { client?: RatecallClient }) {
  const client = useMemo(() => provided ?? createClient(), [provided]);
  const route = useRoute();
  const routeKey = route.name === 'case' ? `case:${route.id}` : JSON.stringify(route);

  // Move to the top and focus the page on navigation, as a full page load would.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [routeKey]);

  return (
    <ClientContext.Provider value={client}>
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <Header staticMode={client.mode === 'static'} />
      <Screen route={route} />
      <Footer />
    </ClientContext.Provider>
  );
}
