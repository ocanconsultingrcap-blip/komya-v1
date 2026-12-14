import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import { MAX_FILE, MAX_FILES, MAX_LINKS, MAX_POST, compressImage, extOf, mimeOf, prettySize } from '../lib/image';
import { POST_CATS } from '../lib/format';

const FILE_EXTS = ['pdf', 'docx', 'xlsx', 'pptx', 'txt', 'csv'];

type ErrBox = { label: string; code: string; message: string; details: string; hint: string; where: string };

function toErrBox(label: string, where: string, e: unknown): ErrBox {
  const o = (e ?? {}) as { code?: string; message?: string; details?: string; hint?: string };
  return { label, where, code: o.code ?? '(non fourni)', message: o.message ?? '(non fourni)', details: o.details ?? '(non fourni)', hint: o.hint ?? '(non fourni)' };
}

export default function PostComposer({ userId, networkId, onPosted }: { userId: string; networkId: string | null; onPosted: () => void }) {
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState(POST_CATS[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [links, setLinks] = useState<string[]>([]);
  const [linkInput, setLinkInput] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [errBoxes, setErrBoxes] = useState<ErrBox[]>([]);
  const [busy, setBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function addPhotos(list: FileList | null) {
    if (!list) return;
    setError('');
    for (const f of Array.from(list)) {
      if (files.length >= MAX_FILES) { setError(MAX_FILES + ' fichiers au maximum par publication.'); break; }
      if (!f.type.startsWith('image/')) { setError('Choisis une photo (JPG, PNG ou WebP).'); continue; }
      try { const small = await compressImage(f); setFiles(prev => (prev.length < MAX_FILES ? [...prev, small] : prev)); }
      catch (e) { setError(frError(e)); }
    }
    if (photoRef.current) photoRef.current.value = '';
  }
  function addFiles(list: FileList | null) {
    if (!list) return;
    setError('');
    for (const f of Array.from(list)) {
      if (files.length >= MAX_FILES) { setError(MAX_FILES + ' fichiers au maximum par publication.'); break; }
      if (!FILE_EXTS.includes(extOf(f.name))) { setError('Formats acceptés : PDF, Word, Excel, PowerPoint, TXT, CSV.'); continue; }
      if (f.size > MAX_FILE) { setError('« ' + f.name + ' » est trop lourd (' + prettySize(f.size) + ') : 1,5 Mo maximum par fichier.'); continue; }
      setFiles(prev => (prev.length < MAX_FILES ? [...prev, f] : prev));
    }
    if (fileRef.current) fileRef.current.value = '';
  }
  function addLink() {
    const u = linkInput.trim();
    if (!u) return;
    if (!/^https?:\/\/\S+$/i.test(u)) { setError('Le lien doit commencer par http:// ou https://'); return; }
    if (links.length >= MAX_LINKS) { setError(MAX_LINKS + ' liens au maximum par publication.'); return; }
    setLinks([...links, u]); setLinkInput(''); setError('');
  }

  async function publish(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || body.length > MAX_POST || busy) return;
    setBusy(true); setError(''); setNotice(''); setErrBoxes([]);
    const boxes: ErrBox[] = [];
    // RESTAURATION du flux v1.5 : les fichiers sont téléversés AVANT la création du post,
    // et le chemin de la première photo est écrit dans posts.image_path — le mécanisme
    // qui affiche les images depuis des mois (colonne encore utilisée par l'affichage).
    const uploaded: { name: string; path: string; mime: string }[] = [];
    for (const f of files) {
      const path = userId + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + f.name.replace(/[^\w.-]/g, '_');
      const up = await supabase.storage.from('post-media').upload(path, f, { contentType: mimeOf(f.name) ?? f.type });
      console.log('[KOMYA upload] ' + f.name + ' → ' + path, '| error=', up.error, '| data=', up.data);
      if (up.error) {
        console.error('[KOMYA upload ERREUR BRUTE]', f.name, up.error);
        boxes.push(toErrBox('Upload de « ' + f.name + ' »', 'storage.from(\'post-media\').upload()', up.error));
        continue;
      }
      uploaded.push({ name: f.name, path, mime: mimeOf(f.name) ?? f.type });
    }
    const firstImage = uploaded.find(u => u.mime.startsWith('image/'));
    // Création du post, avec image_path si une photo a été téléversée (mécanisme historique).
    const { data, error: err, status: pstatus } = await supabase.from('posts')
      .insert({ body, author_id: userId, category, network_id: networkId, ...(firstImage ? { image_path: firstImage.path } : {}) })
      .select('id').single();
    console.log('[KOMYA post insert] status=' + pstatus, '| data=', data, '| error=', err);
    if (err || !data) { setBusy(false); setErrBoxes([toErrBox('Création de la publication', 'posts.insert()', err)]); return; }
    const postId = data.id as string;
    // post_attachments : enregistrement de chaque pièce jointe (nouvelle capacité, erreur brute si refus).
    let attached = 0;
    for (const u of uploaded) {
      const payload = { post_id: postId, path: u.path, name: u.name, mime: u.mime };
      const ins = await supabase.from('post_attachments').insert(payload).select('id').single();
      console.log('[KOMYA attachment insert] payload=', payload, '| status=' + ins.status, '| data=', ins.data, '| error=', ins.error);
      if (ins.error) { console.error('[KOMYA attachment insert ERREUR BRUTE]', ins.error); boxes.push(toErrBox('Enregistrement de « ' + u.name + ' »', 'post_attachments.insert()', ins.error)); continue; }
      attached++;
    }
    for (const l of links) {
      const { error: lerr } = await supabase.rpc('komya_add_post_link', { pid: postId, u: l });
      if (lerr) { console.error('[KOMYA link ERREUR BRUTE]', l, lerr); boxes.push(toErrBox('Lien « ' + l + ' »', 'rpc komya_add_post_link', lerr)); }
    }
    setBusy(false);
    if (boxes.length === 0) { setDraft(''); setFiles([]); setLinks([]); }
    else { setErrBoxes(boxes); setNotice('Publication créée avec ' + attached + ' pièce(s) jointe(s) sur ' + files.length + (firstImage ? '. La première photo est affichée via le mécanisme historique.' : '.')); }
    onPosted();
  }

  const left = MAX_POST - draft.length;
  return (
    <>
      <form className="card" onSubmit={e => void publish(e)}>
        <textarea aria-label="Nouvelle publication" placeholder="Que souhaitez-vous partager ?" value={draft} maxLength={MAX_POST} onChange={e => setDraft(e.target.value)} />
        <small role="status" style={{ color: left < 200 ? '#c0392b' : undefined }}>{draft.length} / 3 000 caractères</small>
        <select aria-label="Catégorie" value={category} onChange={e => setCategory(e.target.value)}>{POST_CATS.map(c => <option key={c}>{c}</option>)}</select>
        <div className="row">
          <label className="filebtn">📷 Photo<input ref={photoRef} className="sr" type="file" accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" multiple onChange={e => void addPhotos(e.target.files)} /></label>
          <label className="filebtn">📎 Fichier<input ref={fileRef} className="sr" type="file" accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv" multiple onChange={e => addFiles(e.target.files)} /></label>
        </div>
        <small>Les photos sont réduites automatiquement. Fichiers : 1,5 Mo maximum chacun, {MAX_FILES} au maximum. Les vidéos ne sont pas acceptées.</small>
        <div className="row">
          <input aria-label="Lien" placeholder="Ajouter un lien (https://…)" value={linkInput} onChange={e => setLinkInput(e.target.value)} />
          <button type="button" className="secondary" onClick={addLink}>Ajouter</button>
        </div>
        {files.map((f, i) => <p key={i}>{f.type.startsWith('image/') ? '🖼️' : '📎'} {f.name} <small>({prettySize(f.size)})</small> <button type="button" className="secondary" onClick={() => setFiles(files.filter((_, j) => j !== i))}>Retirer</button></p>)}
        {links.map((l, i) => <p key={l}>🔗 {l} <button type="button" className="secondary" onClick={() => setLinks(links.filter((_, j) => j !== i))}>Retirer</button></p>)}
        <button disabled={!draft.trim() || busy}>{busy ? 'Publication en cours…' : 'Publier'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {errBoxes.length > 0 && (
        <div role="alert" style={{ border: '2px solid #c0392b', backgroundColor: '#fdecea', color: '#7f1d1d', borderRadius: 8, padding: 12, margin: '8px 0' }}>
          <b>⚠️ {errBoxes.length} erreur(s) lors de la publication</b>
          {notice && <p><small>{notice}</small></p>}
          {errBoxes.map((b, i) => (
            <div key={i} style={{ borderTop: '1px solid #f5c6cb', marginTop: 8, paddingTop: 8 }}>
              <b>{b.label}</b> <small>({b.where})</small>
              <p style={{ margin: '4px 0 0' }}><small><b>code :</b> {b.code}</small></p>
              <p style={{ margin: '2px 0 0' }}><small><b>message :</b> {b.message}</small></p>
              <p style={{ margin: '2px 0 0' }}><small><b>details :</b> {b.details}</small></p>
              <p style={{ margin: '2px 0 0' }}><small><b>hint :</b> {b.hint}</small></p>
            </div>
          ))}
          <button type="button" className="secondary" style={{ marginTop: 8 }} onClick={() => setErrBoxes([])}>Fermer</button>
        </div>
      )}
    </>
  );
}
