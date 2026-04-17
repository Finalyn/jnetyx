import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { sha256OfFile } from '../wallet';
import { Shorten } from '../components/Shorten.jsx';

export default function Verify() {
  const [file, setFile] = useState(null);
  const [hash, setHash] = useState('');
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  async function handleFile(f) {
    if (!f) return;
    setFile(f); setResult(null); setError(null); setLoading(true);
    try {
      const h = await sha256OfFile(f);
      setHash(h);
      await lookup(h);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function lookup(h) {
    try {
      const r = await api.verifyCert(h);
      setResult(r);
    } catch (e) {
      if (e.message.includes('404')) setResult({ certified: false });
      else setError(e.message);
    }
  }

  async function manual() {
    if (!hash) return;
    setResult(null); setLoading(true); setError(null);
    try { await lookup(hash.trim()); } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <>
      <div className="page-header">
        <h1>Vérifier l'authenticité</h1>
        <p>Upload un fichier — ou colle directement son empreinte SHA-256. Jnetyx te dit si c'est l'original, qui l'a certifié et quand.</p>
      </div>

      <div className="card">
        <div
          className={'dropzone' + (drag ? ' drag' : '')}
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files?.[0]); }}
          onClick={() => inputRef.current?.click()}
        >
          <strong>{file ? file.name : 'Cliquer ou glisser un fichier à vérifier'}</strong>
          <span>l'empreinte est calculée localement, rien n'est envoyé</span>
          <input ref={inputRef} type="file" hidden onChange={e => handleFile(e.target.files?.[0])} />
        </div>

        <div className="field" style={{ marginTop: 18 }}>
          <label>ou empreinte SHA-256</label>
          <input className="input" placeholder="empreinte hex (64 caractères)" value={hash} onChange={e => setHash(e.target.value)} />
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={manual} disabled={!hash || loading}>Vérifier l'empreinte</button>
        </div>

        {loading && <div className="flash" style={{ marginTop: 16 }}>Calcul en cours…</div>}
        {error && <div className="flash err" style={{ marginTop: 16 }}>{error}</div>}

        {result && result.certified && (
          <div className="result-box ok" style={{ marginTop: 20 }}>
            <h3 style={{ color: 'var(--success)', marginBottom: 10 }}>✓ Document certifié</h3>
            <div className="kv-row"><span className="k">empreinte</span><span className="v">{result.documentHash}</span></div>
            {result.documentName && <div className="kv-row"><span className="k">nom</span><span className="v">{result.documentName}</span></div>}
            <div className="kv-row"><span className="k">certifié par</span><span className="v">
              <Link to={`/address/${result.certifier}`}>{result.certifier}</Link>
            </span></div>
            <div className="kv-row"><span className="k">le</span><span className="v">{new Date(result.timestamp).toLocaleString()}</span></div>
            {result.blockIndex !== null && (
              <div className="kv-row"><span className="k">bloc</span><span className="v">
                <Link to={`/block/${result.blockIndex}`}>#{result.blockIndex}</Link>
                &nbsp;—&nbsp;<Shorten value={result.blockHash} />
              </span></div>
            )}
            <div className="kv-row"><span className="k">tx id</span><span className="v"><Shorten value={result.txId} /></span></div>
            {result.note && <div className="kv-row"><span className="k">note</span><span className="v">{result.note}</span></div>}
          </div>
        )}

        {result && !result.certified && (
          <div className="result-box warn" style={{ marginTop: 20 }}>
            <h3 style={{ color: 'var(--danger)', marginBottom: 10 }}>✗ Document non certifié</h3>
            <p style={{ color: 'var(--text-dim)', margin: 0 }}>Ce fichier n'est pas présent sur la chain Jnetyx. Il peut s'agir d'une copie modifiée, ou il n'a jamais été certifié.</p>
          </div>
        )}
      </div>
    </>
  );
}
