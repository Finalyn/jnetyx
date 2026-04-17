import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { newKeyPair, walletFromPrivate, loadWallet, saveWallet, clearWallet, buildTransfer } from '../wallet';
import { Shorten } from '../components/Shorten.jsx';

export default function Wallet() {
  const [wallet, setWallet] = useState(null);
  const [importKey, setImportKey] = useState('');
  const [showPriv, setShowPriv] = useState(false);
  const [balance, setBalance] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [txs, setTxs] = useState([]);
  const [certs, setCerts] = useState([]);

  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const TRANSFER_FEE = 0;
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(null);

  useEffect(() => { setWallet(loadWallet()); }, []);

  async function refresh() {
    if (!wallet) return;
    try {
      const r = await api.address(wallet.address);
      setBalance(r.balance); setNonce(r.nonce); setTxs(r.transactions); setCerts(r.certifications);
    } catch {}
  }

  useEffect(() => {
    refresh();
    if (!wallet) return;
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [wallet]);

  async function create() {
    const w = await newKeyPair();
    saveWallet(w); setWallet(w);
    setFlash({ kind: 'ok', msg: 'Wallet créé. Sauvegarde la clé privée en lieu sûr.' });
  }

  async function importWallet() {
    try {
      const w = await walletFromPrivate(importKey.trim());
      saveWallet(w); setWallet(w); setImportKey('');
      setFlash({ kind: 'ok', msg: 'Wallet importé.' });
    } catch (e) { setFlash({ kind: 'err', msg: 'Clé invalide: ' + e.message }); }
  }

  function disconnect() {
    if (!confirm('Supprimer le wallet du navigateur ? Ta clé privée sera perdue si tu ne l\'as pas sauvegardée.')) return;
    clearWallet(); setWallet(null); setBalance(0); setTxs([]); setCerts([]);
  }

  async function send() {
    setFlash(null); setBusy(true);
    try {
      if (!to || !amount) throw new Error('destinataire et montant requis');
      if (Number(balance) < Number(amount) + TRANSFER_FEE) throw new Error('solde insuffisant');
      const tx = await buildTransfer({ wallet, to: to.trim(), amount: Number(amount), fee: TRANSFER_FEE, nonce, note: note || null });
      await api.sendTx(tx);
      setFlash({ kind: 'ok', msg: `Tx envoyée: ${tx.id.slice(0, 16)}…` });
      setTo(''); setAmount(''); setNote('');
      setTimeout(refresh, 500);
    } catch (e) { setFlash({ kind: 'err', msg: e.message }); }
    finally { setBusy(false); }
  }

  if (!wallet) {
    return (
      <>
        <div className="page-header">
          <h1>Wallet Jnetyx</h1>
          <p>Ta clé privée est générée et stockée <b>uniquement dans ce navigateur</b>. Nous ne la voyons jamais. Sauvegarde-la.</p>
        </div>

        {flash && <div className={'flash ' + flash.kind}>{flash.msg}</div>}

        <div className="grid grid-2">
          <div className="card">
            <h3>Nouveau wallet</h3>
            <p style={{ color: 'var(--text-dim)' }}>Génère une paire de clés secp256k1. Aucun enregistrement sur le serveur.</p>
            <button className="btn" onClick={create}>Créer un wallet</button>
          </div>
          <div className="card">
            <h3>Importer une clé</h3>
            <div className="field">
              <label>Clé privée (hex)</label>
              <textarea className="textarea" rows={3} value={importKey} onChange={e => setImportKey(e.target.value)} />
            </div>
            <button className="btn btn-ghost" onClick={importWallet}>Importer</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <h1>Wallet</h1>
        <p>Ton adresse Jnetyx, ton solde JNTX, tes transactions et certifications.</p>
      </div>

      {flash && <div className={'flash ' + flash.kind}>{flash.msg}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h3>Identité</h3>
          <div className="kv-row"><span className="k">adresse</span><span className="v">{wallet.address}</span></div>
          <div className="kv-row"><span className="k">clé publique</span><span className="v"><Shorten value={wallet.publicKey} len={16} /></span></div>
          <div className="kv-row">
            <span className="k">clé privée</span>
            <span className="v">
              {showPriv ? wallet.privateKey : '•'.repeat(40)}
              &nbsp;<button className="btn-ghost btn" style={{ padding: '2px 10px', fontSize: 11 }} onClick={() => setShowPriv(s => !s)}>{showPriv ? 'masquer' : 'afficher'}</button>
            </span>
          </div>
          <div className="btn-row" style={{ marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={() => navigator.clipboard.writeText(wallet.address)}>Copier l'adresse</button>
            <button className="btn btn-ghost" onClick={() => navigator.clipboard.writeText(wallet.privateKey)}>Copier la clé privée</button>
            <button className="btn btn-danger" onClick={disconnect}>Déconnecter</button>
          </div>
        </div>

        <div className="card">
          <h3>Solde</h3>
          <div className="stat-value" style={{ fontSize: 40, color: 'var(--accent-strong)' }}>{balance} <span style={{ fontSize: 18, color: 'var(--text-dim)' }}>JNTX</span></div>
          <div className="stat-sub">nonce {nonce}</div>

          <h3 style={{ marginTop: 24 }}>Envoyer des JNTX</h3>
          <div className="field">
            <label>Destinataire</label>
            <input className="input" placeholder="jntx_…" value={to} onChange={e => setTo(e.target.value)} />
          </div>
          <div className="field">
            <label>Montant (JNTX)</label>
            <input className="input" type="number" min="0" value={amount} onChange={e => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label>Note (optionnel)</label>
            <input className="input" value={note} onChange={e => setNote(e.target.value)} />
          </div>
          <button className="btn" onClick={send} disabled={busy}>{busy ? 'Signature…' : 'Envoyer'}</button>
        </div>
      </div>

      <div className="card">
        <h3>Transactions</h3>
        {txs.length === 0 ? <div className="empty">aucune transaction</div> : (
          <table className="table">
            <thead><tr><th>type</th><th>détails</th><th>montant</th><th>statut</th><th>bloc</th></tr></thead>
            <tbody>
              {txs.map(t => (
                <tr key={t.id}>
                  <td><span className={'badge ' + t.type.toLowerCase()}>{t.type}</span></td>
                  <td className="hash">
                    {t.type === 'TRANSFER' && (t.from === wallet.address ? <>→ <Shorten value={t.to} /></> : <>← <Shorten value={t.from} /></>)}
                    {t.type === 'CERTIFY' && <><Shorten value={t.documentHash} /> {t.documentName && <span style={{ color: 'var(--text-faint)' }}>· {t.documentName}</span>}</>}
                    {t.type === 'COINBASE' && <span>récompense de bloc</span>}
                  </td>
                  <td className="mono">
                    {t.type === 'TRANSFER' ? (t.from === wallet.address ? `-${t.amount + t.fee}` : `+${t.amount}`) :
                      t.type === 'CERTIFY' ? `-${t.fee}` :
                      `+${t.amount}`} JNTX
                  </td>
                  <td><span className={'badge ' + t.status}>{t.status}</span></td>
                  <td>{t.blockIndex != null ? <Link to={`/block/${t.blockIndex}`}>#{t.blockIndex}</Link> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Mes certifications</h3>
        {certs.length === 0 ? <div className="empty">aucune certification</div> : (
          <table className="table">
            <thead><tr><th>document</th><th>hash</th><th>date</th><th>bloc</th></tr></thead>
            <tbody>
              {certs.map(c => (
                <tr key={c.txId}>
                  <td>{c.documentName || '—'}</td>
                  <td><Shorten value={c.documentHash} /></td>
                  <td className="hash">{new Date(c.timestamp).toLocaleString()}</td>
                  <td>{c.blockIndex != null ? <Link to={`/block/${c.blockIndex}`}>#{c.blockIndex}</Link> : <span className="badge pending">pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
