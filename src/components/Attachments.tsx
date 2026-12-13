import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Attachment = { id: string; file_path: string; name: string; type: string; url: string };

export default function Attachments({ postId }: { postId: string }) {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const { data, error: err } = await supabase.from('post_attachments').select('*').eq('post_id', postId);
      if (err) { setError(err.message); return; }
      
      const withUrls = await Promise.all((data || []).map(async (f) => {
        const { data: urlData } = supabase.storage.from('post-media').getPublicUrl(f.file_path);
        return { ...f, url: urlData.publicUrl };
      }));
      setFiles(withUrls);
    }
    void load();
  }, [postId]);

  if (error || files.length === 0) return null;

  const images = files.filter(f => f.type.startsWith('image/'));
  const docs = files.filter(f => !f.type.startsWith('image/'));

  return (
    <div style={{ marginTop: 8, marginBottom: 8 }}>
      {/* GALERIE D'IMAGES */}
      {images.length > 0 && (
        <div style={{ 
          display: 'grid', 
          gap: 4, 
          gridTemplateColumns: images.length === 1 ? '1fr' : '1fr 1fr',
          borderRadius: 8,
          overflow: 'hidden'
        }}>
          {images.slice(0, 4).map((img, i) => (
            <div key={img.id} style={{ position: 'relative', aspectRatio: images.length === 1 ? 'auto' : '1/1', maxHeight: images.length === 1 ? 400 : 'none' }}>
              <img src={img.url} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              {/* Bouton +X si plus de 4 images */}
              {i === 3 && images.length > 4 && (
                <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 24, fontWeight: 'bold' }}>
                  +{images.length - 4}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* DOCUMENTS */}
      {docs.map(f => (
        <a key={f.id} href={f.url} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, backgroundColor: '#f3f4f6', borderRadius: 8, marginTop: 8, textDecoration: 'none', color: '#111827' }}>
          📎 <span style={{ fontWeight: 'bold' }}>{f.name}</span>
        </a>
      ))}
    </div>
  );
}
