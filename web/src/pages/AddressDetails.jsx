import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { Shorten } from '../components/Shorten.jsx';

export default function AddressDetails() {
  const { addr } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try { const r = await api.address(addr); if (alive) setData(r); }
      catch (e) { if (alive) setErr(e.message); }
    };
    tick();
    const t = setInterval(tick, 6000);
    return () => { alive = false; clearInterval(t); };
  }, [addr]);

  if (err) return <div className="flash err">{err}</div>;
  if (!data) return <div className="empty">chargement…</div>;

  return (
    <>
      <div className="page-header">
        <h1>Adresse</h1>
        <p className="hash">{data.address}</p>
      </div>

      <div className="grid grid-3">
        <div className="stat"><div className="stat-label">Solde</div><div className="stat-value">{data.balance} <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>JNTX</span></div></div>
        <div className="stat"><div className="stat-label">Nonce</div><div className="stat-value">{data.nonce}</div></div>
        <div className="stat"><div className="stat-label">Certifications</div><div className="stat-value">{data.certifications.length}</div></div>
      </div>

      <div className="card">
        <h3>Transactions</h3>
        {data.transactions.length === 0 ? <div className="empty">aucune transaction</div> : (
          <table className="table">
            <thead><tr><th>type</th><th>contrepartie</th><th>montant</th><th>fee</th><th>bloc</th></tr></thead>
            <tbody>
              {data.transactions.map(t => (
                <tr key={t.id}>
                  <td><span className={'badge ' + t.type.toLowerCase()}>{t.type}</span></td>
                  <td className="hash">
                    {t.type === 'TRANSFER' && (t.from === data.address ? <>→ <Shorten value={t.to} /></> : <>← <Shorten value={t.from} /></>)}
                    {t.type === 'CERTIFY' && <Shorten value={t.documentHash} />}
                    {t.type === 'COINBASE' && 'récompense de bloc'}
                  </td>
                  <td className="mono">{t.amount || 0}</td>
                  <td className="mono">{t.fee || 0}</td>
                  <td>{t.blockIndex != null ? <Link to={`/block/${t.blockIndex}`}>#{t.blockIndex}</Link> : <span className="badge pending">pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Certifications</h3>
        {data.certifications.length === 0 ? <div className="empty">aucune certification</div> : (
          <table className="table">
            <thead><tr><th>document</th><th>hash</th><th>date</th><th>bloc</th></tr></thead>
            <tbody>
              {data.certifications.map(c => (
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
