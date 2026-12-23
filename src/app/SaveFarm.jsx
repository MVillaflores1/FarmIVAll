// Save button for the whole farm: site plan, structures, designs, build sheets, tasks and logs.
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Menu, MenuButton, MenuItem, MenuList, MenuPopover, MenuTrigger, Text, Tooltip, tokens } from '@fluentui/react-components';
import { SaveRegular, FolderOpenRegular, ChevronDownRegular, CheckmarkCircleRegular } from '@fluentui/react-icons';
import { saveFarmFile, readFarmFile, applyFarmFile, lastSaved, fingerprint } from './farmFile.js';

const clock = (t) => {
  const d = new Date(t), today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export function SaveFarm({ farm }) {
  const [last, setLast] = useState(() => lastSaved());
  const [dirty, setDirty] = useState(() => { const l = lastSaved(); return !l || l.mark !== fingerprint(); });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);       // { text, bad }
  const [incoming, setIncoming] = useState(null); // { snap, filename } waiting for a yes
  const pick = useRef(null);

  // The site plan writes its changes straight to storage from its own frame, so check on a timer.
  useEffect(() => {
    const t = setInterval(() => { const l = lastSaved(); setDirty(!l || l.mark !== fingerprint()); }, 2000);
    return () => clearInterval(t);
  }, []);

  const save = async () => {
    if (busy) return;
    setBusy(true); setNote(null);
    try {
      const r = await saveFarmFile(farm);
      setLast(lastSaved()); setDirty(false);
      setNote({ text: `Saved ${r.filename} to your downloads` });
    } catch (e) {
      if (e?.code !== 'declined') setNote({ text: 'The file couldn’t be saved. Your changes are still kept in this browser.', bad: true });
    }
    setBusy(false);
  };
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveRef.current(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  useEffect(() => { if (!note || note.bad) return undefined; const t = setTimeout(() => setNote(null), 6000); return () => clearTimeout(t); }, [note]);

  const chosen = async (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    try { setIncoming({ snap: await readFarmFile(file), filename: file.name }); } catch (err) { setNote({ text: err.message, bad: true }); }
  };
  const open = () => { applyFarmFile(incoming.snap, incoming.filename); location.reload(); };

  const state = busy ? 'Saving…' : dirty ? (last ? 'Unsaved changes' : 'Not saved to a file yet') : `Saved ${clock(last.at)}`;
  return (
    <>
      <Text size={200} role="status" style={{ color: dirty && !busy ? tokens.colorPaletteMarigoldForeground2 : tokens.colorNeutralForeground3, display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
        {!dirty && !busy && <CheckmarkCircleRegular />}{state}
      </Text>
      <div style={{ display: 'inline-flex' }}>
        <Tooltip content="Save the whole farm to a file (Ctrl+S)" relationship="description">
          <Button appearance={dirty ? 'primary' : 'outline'} icon={<SaveRegular />} disabled={busy} onClick={save} style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}>Save</Button>
        </Tooltip>
        <Menu positioning="below-end">
          <MenuTrigger disableButtonEnhancement>
            <MenuButton appearance={dirty ? 'primary' : 'outline'} aria-label="More save options" icon={<ChevronDownRegular />} menuIcon={null} style={{ minWidth: 0, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, marginLeft: 1 }} />
          </MenuTrigger>
          <MenuPopover><MenuList>
            <MenuItem icon={<SaveRegular />} secondaryContent="Ctrl+S" onClick={save}>Save farm to a file</MenuItem>
            <MenuItem icon={<FolderOpenRegular />} onClick={() => pick.current?.click()}>Open a farm file…</MenuItem>
          </MenuList></MenuPopover>
        </Menu>
      </div>
      <input ref={pick} type="file" accept=".json,application/json" hidden onChange={chosen} />
      {note && (
        <div role={note.bad ? 'alert' : 'status'} style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 1000, maxWidth: 420, padding: '10px 14px', borderRadius: 8, boxShadow: tokens.shadow16,
          background: note.bad ? tokens.colorPaletteRedBackground2 : tokens.colorNeutralBackgroundInverted, color: note.bad ? tokens.colorPaletteRedForeground2 : tokens.colorNeutralForegroundInverted }}>
          <Text>{note.text}</Text>
          {note.bad && <Button appearance="transparent" size="small" onClick={() => setNote(null)} style={{ marginLeft: 8 }}>Dismiss</Button>}
        </div>
      )}
      <Dialog open={!!incoming} onOpenChange={(_, d) => { if (!d.open) setIncoming(null); }}>
        <DialogSurface><DialogBody>
          <DialogTitle>Open this farm file?</DialogTitle>
          <DialogContent>
            {incoming && <Text block>{incoming.filename}, saved {new Date(incoming.snap.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.</Text>}
            <Text block style={{ marginTop: 8 }}>It replaces the farm in this browser: the site plan, structures, designs, build sheets, tasks and logs.{dirty ? ' You have changes that aren’t in a saved file; save first if you want to keep them.' : ''}</Text>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={() => setIncoming(null)}>Cancel</Button>
            <Button appearance="primary" onClick={open}>Replace and open</Button>
          </DialogActions>
        </DialogBody></DialogSurface>
      </Dialog>
    </>
  );
}
