// Product catalog: the real products this farm buys. Add one from a photo, a screenshot of its spec sheet, pasted text or a name,
// and it becomes something you can place in any building's design (Equipment → My products) and price in a build sheet.
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Dropdown, Field, Input, MessageBar, MessageBarBody, Option, Spinner, Text, Textarea, Title2, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular, ImageRegular, SparkleRegular, BoxRegular } from '@fluentui/react-icons';
import { SYSTEMS, storedProducts, saveProducts } from '../shared/equipment.js';

const MOUNTS = [['floor', 'Sits on the floor'], ['wall', 'Fixed to a wall'], ['ceiling', 'Hangs from the ceiling'], ['roof', 'On the roof']];
const SHAPES = [['box', 'Box'], ['cyl', 'Round or tank'], ['fan', 'Fan'], ['bulb', 'Lamp'], ['table', 'Table'], ['frame', 'Open frame or rack']];
const BLANK = { name: '', brand: '', model: '', sys: 'Furniture and storage', mount: 'floor', shape: 'box', w: '', d: '', h: '', spec: '', val: '', unit: '', price: '', supplier: '', notes: '', photo: '', specs: [] };
const money = (v) => (v === '' || v == null ? '' : `₱${Math.round(+v).toLocaleString()}`);

let sampleP = null;
const getSample = () => (sampleP ||= (typeof window.claude?.use === 'function' ? Promise.race([window.claude.use('sample').catch(() => null), new Promise((r) => setTimeout(() => r(null), 20000))]) : Promise.resolve(null)));

// Shrinks a picture: one copy small enough to send for reading, one tiny copy to keep with the product.
async function shrink(file, max) {
  const img = await createImageBitmap(file), k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
const toBlob = (c) => new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));

const ASK = `You are filling in a product record for a farm construction app in the Philippines. Read the product from the pictures and text supplied and reply with ONE JSON object and nothing else.
Fields:
"name": short product name a builder would say, such as "Exhaust fan, 36 in" or "550 W solar panel"
"brand": maker, or ""
"model": model number, or ""
"sys": one of ${JSON.stringify(Object.keys(SYSTEMS))}
"mount": one of "floor", "wall", "ceiling", "roof" (where it is installed)
"shape": one of "box", "cyl", "fan", "bulb", "table", "frame" (closest simple 3D shape)
"w", "d", "h": width, depth and height in METRES as numbers. Convert from mm, cm or inches. Use null for any you cannot find; do not guess.
"spec": the one headline rating's name, such as "Power", "Airflow", "Volume", "Storage", "Rating", or ""
"val": that rating as a number, or null
"unit": its unit, such as "W", "Wp", "kW", "kWh", "L", "m³/h", "kVA", or ""
"price": price in Philippine pesos as a number ONLY if a price is printed in what was supplied; otherwise null. Never estimate a price.
"supplier": seller or store if shown, or ""
"specs": up to 8 other useful facts as [["label","value"], ...], such as voltage, weight, material, warranty
"unsure": a short list of field names you were not confident about
Only report what is shown or stated. If nothing identifies a product, reply {"error":"what is missing"}.`;

export function Products({ s }) {
  const [list, setList] = useState(() => storedProducts());
  const [dlg, setDlg] = useState(null);   // product being added or edited
  const keep = (next) => { setList(next); saveProducts(next); };
  return (
    <div className={s.page}>
      <div className={s.head}>
        <div><Title2 as="h1">Products</Title2><Text block className={s.muted}>The fans, lights, panels, pumps and fittings you buy. Add one and it can be placed in any building.</Text></div>
        <Button appearance="primary" icon={<AddRegular />} onClick={() => setDlg({ ...BLANK })}>Add product</Button>
      </div>
      {list.length ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {list.map((p) => (
            <div key={p.id} className={s.panel} style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div style={{ height: 150, background: tokens.colorNeutralBackground3, display: 'grid', placeItems: 'center' }}>
                {p.photo ? <img src={p.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <BoxRegular fontSize={48} style={{ color: tokens.colorNeutralForeground4 }} />}
              </div>
              <div style={{ padding: '12px 14px', display: 'grid', gap: 4, flex: 1 }}>
                <Text weight="semibold">{p.name}</Text>
                <Text size={200} className={s.muted}>{[p.brand, p.model].filter(Boolean).join(' ') || 'No brand recorded'}</Text>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0' }}>
                  <Badge appearance="tint" color="informative">{p.sys}</Badge>
                  {p.val !== '' && p.val != null && <Badge appearance="outline">{p.val} {p.unit}</Badge>}
                </div>
                <Text size={200}>{[p.w, p.d, p.h].every((v) => v !== '' && v != null) ? `${p.w} × ${p.d} × ${p.h} m` : 'Size not set'}{p.price !== '' && p.price != null ? ` · ${money(p.price)}` : ''}</Text>
                <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 8 }}>
                  <Button size="small" icon={<EditRegular />} onClick={() => setDlg({ ...BLANK, ...p })}>Edit</Button>
                  <Button size="small" appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${p.name}`} onClick={() => keep(list.filter((x) => x.id !== p.id))} />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={s.panel} style={{ textAlign: 'center', padding: 40 }}>
          <BoxRegular fontSize={40} style={{ color: tokens.colorNeutralForeground4 }} />
          <Text block weight="semibold" style={{ marginTop: 8 }}>No products yet</Text>
          <Text block className={s.muted} style={{ maxWidth: 460, margin: '4px auto 14px' }}>Upload a photo of a product or a screenshot of its spec sheet. The app reads the name, size and rating, you check them, and the product is ready to place in a design.</Text>
          <Button appearance="primary" icon={<AddRegular />} onClick={() => setDlg({ ...BLANK })}>Add your first product</Button>
        </div>
      )}
      <Text block size={200} className={s.muted} style={{ marginTop: 14 }}>To use a product: open a structure’s design, choose Equipment, then My products.</Text>
      {dlg && <ProductDialog start={dlg} close={() => setDlg(null)} save={(p) => { keep(p.id ? list.map((x) => (x.id === p.id ? p : x)) : [...list, { ...p, id: 'prod-' + Date.now().toString(36), added: Date.now() }]); setDlg(null); }} />}
    </div>
  );
}

function ProductDialog({ start, close, save }) {
  const [p, setP] = useState(start);
  const [files, setFiles] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);       // { intent, text }
  const [unsure, setUnsure] = useState([]);
  const [can, setCan] = useState(null);       // null: checking, true/false: reading available
  const pick = useRef(null), stop = useRef(null);
  useEffect(() => { let on = true; getSample().then((x) => on && setCan(!!x)); return () => { on = false; stop.current?.abort(); }; }, []);
  const set = (k) => (_, v) => setP({ ...p, [k]: v.value ?? v.optionValue });
  const hint = (k) => (unsure.includes(k) ? { validationState: 'warning', validationMessage: 'Check this one' } : {});

  const addFiles = async (fl) => {
    const imgs = [...fl].filter((f) => f.type.startsWith('image/')).slice(0, 4);
    if (imgs.length < fl.length) setMsg({ intent: 'warning', text: 'Only pictures can be read. For a PDF spec sheet, take a screenshot of the page with the specifications.' });
    setFiles(imgs);
    if (imgs[0] && !p.photo) { try { const c = await shrink(imgs[0], 320); setP((x) => ({ ...x, photo: c.toDataURL('image/jpeg', 0.8) })); } catch (e) { /* unreadable picture */ } }
  };
  const read = async () => {
    setBusy(true); setMsg(null);
    try {
      const sample = await getSample(); if (!sample) throw { code: 'not_granted' };
      const blobs = []; for (const f of files) blobs.push(await toBlob(await shrink(f, 1280)));
      stop.current = new AbortController();
      const r = await sample(`${ASK}\n\nText supplied by the user (may be empty):\n${text.trim().slice(0, 4000) || '(none)'}`, { ...(blobs.length ? { images: blobs } : {}), signal: stop.current.signal });
      const m = r.text.match(/\{[\s\S]*\}/); const o = m ? JSON.parse(m[0]) : null;
      if (!o || o.error) { setMsg({ intent: 'warning', text: o?.error ? `Couldn’t identify a product: ${String(o.error).slice(0, 160)}` : 'Couldn’t read a product from that. Fill in the details below.' }); setBusy(false); return; }
      const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(3) : '');
      const one = (v, list, d) => (list.includes(v) ? v : d), str = (v) => (typeof v === 'string' ? v.slice(0, 120) : '');
      setP((x) => ({ ...x, name: str(o.name) || x.name, brand: str(o.brand), model: str(o.model), sys: one(o.sys, Object.keys(SYSTEMS), x.sys), mount: one(o.mount, MOUNTS.map((a) => a[0]), x.mount), shape: one(o.shape, SHAPES.map((a) => a[0]), x.shape),
        w: num(o.w), d: num(o.d), h: num(o.h), spec: str(o.spec), val: num(o.val), unit: str(o.unit).slice(0, 12), price: num(o.price), supplier: str(o.supplier),
        specs: Array.isArray(o.specs) ? o.specs.filter((a) => Array.isArray(a) && a.length === 2).slice(0, 8).map(([a, b]) => [str(String(a)), str(String(b))]) : [] }));
      setUnsure(Array.isArray(o.unsure) ? o.unsure.map(String) : []);
      setMsg({ intent: 'success', text: 'Read from what you supplied. Check each field before saving, especially the size.' });
    } catch (e) {
      if (e?.name !== 'AbortError') setMsg({ intent: 'error', text: e?.code === 'rate_limited' ? 'Reading is busy right now. Try again in a minute, or fill in the details yourself.' : e?.code === 'not_granted' ? 'Reading isn’t available here. Fill in the details yourself.' : 'Reading didn’t work this time. Fill in the details yourself, or try again.' });
    }
    setBusy(false);
  };
  const ok = p.name.trim() && +p.w > 0 && +p.d > 0 && +p.h > 0;
  const two = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }, three = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 };
  return (
    <Dialog open onOpenChange={(_, v) => !v.open && close()}>
      <DialogSurface style={{ maxWidth: 720 }}><DialogBody>
        <DialogTitle>{start.id ? `Edit ${start.name}` : 'Add a product'}</DialogTitle>
        <DialogContent style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 14, padding: 12, borderRadius: 8, background: tokens.colorNeutralBackground3 }}>
            <button onClick={() => pick.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
              style={{ height: 130, borderRadius: 8, border: `1.5px dashed ${tokens.colorNeutralStroke1}`, background: tokens.colorNeutralBackground1, display: 'grid', placeItems: 'center', cursor: 'pointer', overflow: 'hidden', padding: 0, font: 'inherit', color: tokens.colorNeutralForeground3 }}>
              {p.photo ? <img src={p.photo} alt="Product" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <span style={{ display: 'grid', justifyItems: 'center', gap: 4, padding: 8 }}><ImageRegular fontSize={28} /><span style={{ fontSize: 12 }}>Choose or drop pictures</span></span>}
            </button>
            <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
              <Text size={300}>Add a photo of the product, its label or box, or a screenshot of the spec sheet. Up to 4 pictures{files.length ? ` (${files.length} chosen)` : ''}.</Text>
              <Textarea value={text} onChange={(_, v) => setText(v.value)} placeholder="Or paste the product name, listing text or specifications here" rows={3} resize="vertical" />
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <Button appearance="primary" icon={busy ? <Spinner size="tiny" /> : <SparkleRegular />} disabled={busy || can === false || (!files.length && !text.trim())} onClick={read}>{busy ? 'Reading…' : 'Read the product'}</Button>
                {busy && <Button appearance="subtle" onClick={() => { stop.current?.abort(); setBusy(false); }}>Stop</Button>}
                {can === false && <Text size={200} style={{ color: tokens.colorNeutralForeground3 }}>Automatic reading works when this page is open on claude.ai. Here, fill in the details below.</Text>}
              </div>
            </div>
          </div>
          {msg && <MessageBar intent={msg.intent} layout="multiline"><MessageBarBody>{msg.text}</MessageBarBody></MessageBar>}
          <div style={two}>
            <Field label="Product name" required {...hint('name')}><Input value={p.name} onChange={set('name')} /></Field>
            <Field label="Used for" {...hint('sys')}><Dropdown value={p.sys} selectedOptions={[p.sys]} onOptionSelect={set('sys')} style={{ minWidth: 0 }}>{Object.keys(SYSTEMS).map((x) => <Option key={x}>{x}</Option>)}</Dropdown></Field>
          </div>
          <div style={two}>
            <Field label="Brand" {...hint('brand')}><Input value={p.brand} onChange={set('brand')} /></Field>
            <Field label="Model" {...hint('model')}><Input value={p.model} onChange={set('model')} /></Field>
          </div>
          <div style={three}>
            <Field label="Width (m)" required {...hint('w')}><Input type="number" min="0" step="0.01" value={p.w} onChange={set('w')} /></Field>
            <Field label="Depth (m)" required {...hint('d')}><Input type="number" min="0" step="0.01" value={p.d} onChange={set('d')} /></Field>
            <Field label="Height (m)" required {...hint('h')}><Input type="number" min="0" step="0.01" value={p.h} onChange={set('h')} /></Field>
          </div>
          <div style={two}>
            <Field label="Installed" {...hint('mount')}><Dropdown value={MOUNTS.find((m) => m[0] === p.mount)[1]} selectedOptions={[p.mount]} onOptionSelect={set('mount')} style={{ minWidth: 0 }}>{MOUNTS.map(([k, l]) => <Option key={k} value={k}>{l}</Option>)}</Dropdown></Field>
            <Field label="Drawn as" {...hint('shape')}><Dropdown value={SHAPES.find((m) => m[0] === p.shape)[1]} selectedOptions={[p.shape]} onOptionSelect={set('shape')} style={{ minWidth: 0 }}>{SHAPES.map(([k, l]) => <Option key={k} value={k}>{l}</Option>)}</Dropdown></Field>
          </div>
          <div style={three}>
            <Field label="Main rating" hint="Such as Power or Volume" {...hint('spec')}><Input value={p.spec} onChange={set('spec')} /></Field>
            <Field label="Value" {...hint('val')}><Input type="number" min="0" value={p.val} onChange={set('val')} /></Field>
            <Field label="Unit" hint="W, kW, L, kWh…" {...hint('unit')}><Input value={p.unit} onChange={set('unit')} /></Field>
          </div>
          <div style={two}>
            <Field label="Price each (₱)" hint="Only what you paid or were quoted" {...hint('price')}><Input type="number" min="0" value={p.price} onChange={set('price')} /></Field>
            <Field label="Supplier" {...hint('supplier')}><Input value={p.supplier} onChange={set('supplier')} /></Field>
          </div>
          {p.specs?.length > 0 && <div><Text size={200} weight="semibold" block>Other details read from the upload</Text>
            {p.specs.map(([k, v], i) => <Text key={i} size={200} block style={{ color: tokens.colorNeutralForeground2 }}>{k}: {v}</Text>)}</div>}
          <Field label="Notes"><Textarea value={p.notes} onChange={set('notes')} resize="vertical" /></Field>
        </DialogContent>
        <DialogActions><Button onClick={close}>Cancel</Button><Button appearance="primary" disabled={!ok} onClick={() => save({ ...p, name: p.name.trim(), w: +p.w, d: +p.d, h: +p.h, val: p.val === '' ? '' : +p.val, price: p.price === '' ? '' : +p.price })}>{start.id ? 'Save changes' : 'Add to catalog'}</Button></DialogActions>
      </DialogBody></DialogSurface>
    </Dialog>
  );
}
