import { Button, Divider, Field, Input, Text, Title1, makeStyles, tokens } from '@fluentui/react-components';
import { Silhouette } from './Silhouette.jsx';
import { SITE, px } from '../config/site.js';

const ring = SITE.boundaryPx.map(px);
const useS = makeStyles({
  page: { minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(360px, 480px)', background: tokens.colorNeutralBackground1, '@media (max-width: 860px)': { gridTemplateColumns: '1fr' } },
  story: { background: '#1c2620', color: '#e9eee9', padding: '56px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', '@media (max-width: 860px)': { display: 'none' } },
  pitch: { maxWidth: '30ch', fontSize: '34px', lineHeight: '1.15', fontWeight: 650, letterSpacing: '-0.02em', margin: 0 },
  form: { padding: '56px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '16px', maxWidth: '440px', width: '100%', margin: '0 auto' },
});

export function SignIn({ onDone }) {
  const s = useS();
  return (
    <div className={s.page}>
      <aside className={s.story}>
        <Text weight="semibold" size={400}>FarmIVAll</Text>
        <div>
          <Silhouette ring={ring} size={220} fill="rgba(232,163,23,.10)" />
          <p className={s.pitch}>Plan the farm before you pour the first post.</p>
          <p style={{ maxWidth: '44ch', color: '#b9c4bc', lineHeight: 1.6 }}>Lay out broiler houses, pig pens, water and roads on your own land, check spacing and costs, then follow every flock once you are running.</p>
        </div>
        <Text size={200} style={{ color: '#8e9a92' }}>Prototype. Sign-in is simulated and nothing is sent anywhere.</Text>
      </aside>
      <main className={s.form}>
        <Title1 as="h1">Sign in</Title1>
        <Text style={{ color: tokens.colorNeutralForeground3 }}>Use your work or personal Microsoft account, or your email.</Text>
        <Button appearance="primary" size="large" onClick={onDone}>Continue with Microsoft</Button>
        <Divider style={{ flexGrow: 0 }}>or</Divider>
        <Field label="Email"><Input type="email" placeholder="you@example.com" size="large" /></Field>
        <Button size="large" onClick={onDone}>Email me a sign-in link</Button>
        <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>New here? Signing in creates your account and a free farm.</Text>
      </main>
    </div>
  );
}
