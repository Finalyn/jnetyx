import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { loadWallet, buildCertification, sha256OfFile } from '../wallet';
import { Shorten } from '../components/Shorten.jsx';

export default function Certify() {
  const [wallet, setWallet] = useState(null);
  const [file, setFile] = useState(null);
  const [hash, setHash] = useState('');
  const [certFee, setCertFee] = useState(1);
  const [note, setNote] = useState('');
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [existing, setExisting] = useState(null);
  const [balance, setBalance] = useState(0);
  const [nonce, setNonce] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => { setWallet(loadWallet()); }, []);

  useEffect(() => {
    api.info().then(i => { if (typeof i.certFee === 'number') setCertFee(i.certFee); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!wallet) return;
    api.address(wallet.address).then(r => { setBalance(r.balance); setNonce(r.nonce); }).catch(() => {});
  }, [wallet, success]);

  async function handleFile(f) {
    if (!f) return;
    setFile(f); setError(null); setSuccess(null); setExisting(null);
    try {
      const h = await sha256OfFile(f);
      setHash(h);
      try {
        const check = await api.verifyCert(h);
        if (check.certified) setExisting(check);
      } catch {}
    } catch (e) { setError(e.message); }
  }

  async function submit() {
    setError(null); setSuccess(null);
    if (!wallet) return setError('Créez un wallet d\'abord (onglet Wallet).');
    if (!hash) return setError('Aucun document sélectionné.');
    if (balance < certFee) return setError(`Solde insuffisant — il faut au moins ${certFee} JNTX (vous avez ${balance}). Mine un bloc pour en obtenir.`);
    setBusy(true);
    try {
      const tx = await buildCertification({
        wallet,
        documentHash: hash,
        documentName: file?.name || null,
        documentSize: file?.size || null,
        fee: certFee,
        nonce,
        note: note || null,
      });
      await api.sendTx(tx);
      setSuccess(tx.id);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-header">
        <h1>Certifier un document</h1>
        <p>Glisse un fichier ici. Jnetyx calcule son empreinte SHA-256 dans ton navigateur et l'inscrit sur la chain. Le fichier lui-même ne quitte jamais ta machine.</p>
      </div>

      {!wallet && (
        <div className="card">
          <h3>Wallet requis</h3>
          <p style={{ color: 'var(--text-dim)' }}>Tu dois d'abord créer un wallet Jnetyx pour signer la certification.</p>
          <Link to="/wallet" className="btn" style={{ marginTop: 10 }}>Créer un wallet</Link>
        </div>
      )}

      {wallet && (
        <div className="grid grid-2">
          <div className="card">
            <h3>Document</h3>
            <div
              className={'dropzone' + (drag ? ' drag' : '')}
              onDragOver={e => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files?.[0]); }}
              onClick={() => inputRef.current?.click()}
            >
              <strong>{file ? file.name : 'Cliquer ou glisser un fichier'}</strong>
              {file ? (
                <span>{(file.size / 1024).toFixed(1)} KB · empreinte calculée localement</span>
              ) : (
                <span>n'importe quel type — PDF, image, contrat, code, plan…</span>
              )}
              <input ref={inputRef} type="file" hidden onChange={e => handleFile(e.target.files?.[0])} />
            </div>

            {hash && (
              <div className="result-box" style={{ marginTop: 16 }}>
                <div className="kv-row"><span className="k">SHA-256</span><span className="v">{hash}</span></div>
                {file && <div className="kv-row"><span className="k">Nom</span><span className="v">{file.name}</span></div>}
                {file && <div className="kv-row"><span className="k">Taille</span><span className="v">{file.size} B</span></div>}
              </div>
            )}

            {existing && (
              <div className="result-box warn" style={{ marginTop: 12 }}>
                <strong style={{ color: 'var(--warning)' }}>Déjà certifié</strong>
                <div className="kv-row"><span className="k">par</span><span className="v"><Shorten value={existing.certifier} /></span></div>
                <div className="kv-row"><span className="k">le</span><span className="v">{new Date(existing.timestamp).toLocaleString()}</span></div>
              </div>
            )}
          </div>

          <div className="card">
            <h3>Signer & émettre</h3>

            <div className="field">
              <label>Signataire</label>
              <div className="hash">{wallet.address}</div>
              <div className="stat-sub" style={{ marginTop: 6 }}>Solde : <b style={{ color: 'var(--accent)' }}>{balance} JNTX</b></div>
            </div>

            <div className="field">
              <label>Coût</label>
              <div className="stat-value" style={{ fontSize: 18, marginTop: 4 }}>{certFee} <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>JNTX</span></div>
            </div>

            <div className="field">
              <label>Note (optionnel)</label>
              <input className="input" placeholder="Contrat Alice v3, plan de masse, …" value={note} onChange={e => setNote(e.target.value)} />
            </div>

            {error && <div className="flash err">{error}</div>}
            {success && (
              <div className="flash ok">
                Transaction émise — <Shorten value={success} /> — elle sera intégrée au prochain bloc miné.
              </div>
            )}

            <button className="btn" onClick={submit} disabled={busy || !hash || !!existing}>
              {busy ? 'Signature…' : 'Certifier maintenant'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
