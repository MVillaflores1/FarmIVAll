// PROTOTYPE (branch prototype/saas-shell): FarmIVAll as a SaaS product. React + Fluent UI 2.
// Three home-screen layouts, switchable with ?variant=A|B|C or the bar at the bottom. Sign-in is simulated;
// farms you create are kept in this browser only. The real build moves data to Azure and sign-in to Microsoft Entra.
import '@fontsource-variable/public-sans';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FluentProvider } from '@fluentui/react-components';
import { lightTheme, darkTheme } from './theme.js';
import { loadFarms, addFarm } from './data.js';
import { SignIn } from './SignIn.jsx';
import { Wizard } from './Wizard.jsx';
import { PlannerPage } from './PlannerPage.jsx';
import { Switcher } from './Switcher.jsx';
import { Workspace } from './variants/Workspace.jsx';
import { Atlas } from './variants/Atlas.jsx';
import { Today } from './variants/Today.jsx';

const VARIANTS = [{ key: 'A', name: 'Workspace', C: Workspace }, { key: 'B', name: 'Atlas', C: Atlas }, { key: 'C', name: 'Today', C: Today }];
const param = (k) => new URLSearchParams(location.search).get(k);

function App() {
  const [route, setRoute] = useState(() => { try { return sessionStorage.getItem('PROTOTYPE-signed-in') ? 'home' : 'signin'; } catch (e) { return 'signin'; } });
  const [farmId, setFarmId] = useState(null);
  const [variant, setVariant] = useState(() => (VARIANTS.some((v) => v.key === param('variant')) ? param('variant') : 'A'));
  const [farms, setFarms] = useState(loadFarms);
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'); const h = (e) => setDark(e.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  useEffect(() => { const u = new URL(location.href); u.searchParams.set('variant', variant); history.replaceState(null, '', u); }, [variant]);
  useEffect(() => {
    document.body.style.margin = '0';
    const st = document.createElement('style');
    st.textContent = '*, *::before, *::after { box-sizing: border-box; } :focus-visible { outline-offset: 2px; }';
    document.head.appendChild(st);
  }, []);

  const open = (id) => { setFarmId(id); setRoute('farm'); };
  const V = VARIANTS.find((v) => v.key === variant).C;
  const farm = farms.find((f) => f.id === farmId);
  let page;
  if (route === 'signin') page = <SignIn onDone={() => { try { sessionStorage.setItem('PROTOTYPE-signed-in', '1'); } catch (e) { /* ignore */ } setRoute('home'); }} />;
  else if (route === 'new') page = <Wizard onCancel={() => setRoute('home')} onCreate={(f) => { addFarm(f); setFarms(loadFarms()); open(f.id); }} />;
  else if (route === 'farm' && farm) page = <PlannerPage farm={farm} farms={farms} onBack={() => setRoute('home')} onOpen={open} />;
  else page = <V farms={farms} onOpen={open} onNew={() => setRoute('new')} />;
  return (
    <FluentProvider theme={dark ? darkTheme : lightTheme} style={{ minHeight: '100vh' }}>
      {page}
      {route === 'home' && <Switcher variants={VARIANTS} current={variant} onChange={setVariant} />}
    </FluentProvider>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
