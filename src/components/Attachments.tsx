import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

async function postMediaUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from('post-media')
    .createSignedUrl(path, 60 * 60);
  return !error && data?.signedUrl ? data.signedUrl : null;
}

type Attachment = {
  id: string;
  path: string | null;
  name: string | null;
  mime: string | null;
  signedUrl: string;
};

type Link = {
  id: string;
  url: string;
};

export default function Attachments({
  postId,
  legacyPath,
}: {
  postId: string;
  legacyPath?: string | null;
}) {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [legacy, setLegacy] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      // kind peut être NULL pour les anciens fichiers ; l'inclure explicitement.
      const [{ data: attachments }, { data: postLinks }] = await Promise.all([
        supabase
          .from('post_attachments')
          .select('id,path,name,mime')
          .eq('post_id', postId)
          .or('kind.neq.link,kind.is.null'),
        supabase
          .from('post_attachments')
          .select('id,url')
          .eq('post_id', postId)
          .eq('kind', 'link'),
      ]);

      if (!mounted) return;

      // Le bucket post-media devient privé : chaque fichier est signé après
      // vérification de la visibilité de sa publication par les politiques Storage.
      const signedFiles = await Promise.all((attachments ?? []).map(async (file) => {
        const signedUrl = await postMediaUrl(file.path);
        return signedUrl ? { ...file, signedUrl } : null;
      }));
      const signedLegacy = legacyPath ? await postMediaUrl(legacyPath) : null;

      if (!mounted) return;
      setFiles(signedFiles.filter((file): file is Attachment => file !== null));
      setLinks((postLinks ?? []) as Link[]);
      setLegacy(signedLegacy);
    }

    void load();
    return () => { mounted = false; };
  }, [postId, legacyPath]);

  const images = files.filter(file => (file.mime ?? '').startsWith('image/'));
  const docs = files.filter(file => !(file.mime ?? '').startsWith('image/'));

  const allImages = legacy
    ? [{ id: 'legacy', name: '', mime: 'image/', signedUrl: legacy }, ...images]
    : images;

  function icon(mime?: string | null) {
    const m = (mime ?? '').toLowerCase();
    if (m.includes('pdf')) return '📕';
    if (m.includes('word')) return '📘';
    if (m.includes('sheet') || m.includes('excel')) return '📗';
    if (m.includes('presentation') || m.includes('powerpoint')) return '📙';
    if (m.includes('text')) return '📄';
    if (m.includes('csv')) return '📊';
    return '📎';
  }

  if (allImages.length === 0 && docs.length === 0 && links.length === 0) return null;

  return (
    <div style={{ marginTop: 8 }}>
      {allImages.length > 0 && (
        <div
          style={{
            display: 'grid',
            gap: 4,
            gridTemplateColumns: allImages.length === 1 ? '1fr' : '1fr 1fr',
            borderRadius: 8,
            overflow: 'hidden',
          }}
        >
          {allImages.slice(0, 4).map(img => (
            <img
              key={img.id}
              src={img.signedUrl}
              alt={img.name ?? ''}
              loading="lazy"
              style={{ width: '100%', maxHeight: 400, objectFit: 'cover' }}
            />
          ))}
        </div>
      )}

      {docs.map(file => (
        <a
          key={file.id}
          href={file.signedUrl}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: 12,
            marginTop: 8,
            background: '#f5f5f5',
            borderRadius: 8,
            textDecoration: 'none',
            color: '#111',
          }}
        >
          <span style={{ fontSize: 22 }}>{icon(file.mime)}</span>
          <span>{file.name}</span>
        </a>
      ))}

      {links.map(link => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'block',
            marginTop: 8,
            padding: 12,
            borderRadius: 8,
            background: '#eef6ff',
            color: '#2563eb',
            textDecoration: 'none',
            wordBreak: 'break-all',
          }}
        >
          🔗 {link.url}
        </a>
      ))}
    </div>
  );
}
