// PROTOTYPE (branch prototype/saas-shell): FarmIVAll as a polished product for one farm. React + Fluent UI 2.
// Sign-in is simulated; data stays in this browser. The real build moves data to Azure and sign-in to Microsoft Entra.
import '@fontsource-variable/public-sans';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FluentProvider } from '@fluentui/react-components';
import { lightTheme, darkTheme } from './theme.js';
import { loadFarms } from './data.js';
import { SignIn } from './SignIn.jsx';
import { FarmApp } from './FarmApp.jsx';

function App() {
  const [signedIn, setSignedIn] = useState(() => { try { return !!sessionStorage.getItem('PROTOTYPE-signed-in'); } catch (e) { return false; } });
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'); const h = (e) => setDark(e.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  useEffect(() => {
    document.body.style.margin = '0';
    const st = document.createElement('style');
    st.textContent = '*, *::before, *::after { box-sizing: border-box; } @media (max-width: 900px) { .ov2 { grid-template-columns: 1fr !important; } } .fp-side > *, .fp-side .fui-Field { min-width: 0; } .fp-side .fui-SpinButton, .fp-side .fui-Input, .fp-side .fui-Dropdown { min-width: 0; width: 100%; }';
    document.head.appendChild(st);
  }, []);
  const farm = loadFarms().find((f) => f.id === 'demo');
  return (
    <FluentProvider theme={dark ? darkTheme : lightTheme} style={{ minHeight: '100vh' }}>
      {signedIn ? <FarmApp farm={farm} /> : <SignIn onDone={() => { try { sessionStorage.setItem('PROTOTYPE-signed-in', '1'); } catch (e) { /* ignore */ } setSignedIn(true); }} />}
    </FluentProvider>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
