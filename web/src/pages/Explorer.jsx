import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Shorten } from '../components/Shorten.jsx';

export default function Explorer() {
  const [tab, setTab] = useState('blocks');
  const [blocks, setBlocks] = useState([]);
  const [mempool, setMempool] = useState([]);
  const [certs, setCerts] = useState([]);
  const [query, setQuery] = useState('');
  const nav = useNavigate();

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const [b, m, c] = await Promise.all([api.blocks(30), api.mempool(), api.certifications({ limit: 50 })]);
        if (!alive) return;
        setBlocks(b.blocks); setMempool(m); setCerts(c);
      } catch {}
    };
    tick();
    const t = setInterval(tick, 4000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  function onSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (q.startsWith('jntx_')) nav(`/address/${q}`);
    else if (/^\d+$/.test(q)) nav(`/block/${q}`);
    else nav(`/block/${q}`);
  }

  return (
    <>
      <div className="page-header">
        <h1>Explorateur</h1>
        <p>Parcours les blocs, transactions en attente et certifications récentes de la chain Jnetyx.</p>
      </div>

      <form className="card" onSubmit={onSearch} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <input
          className="input"
          placeholder="Rechercher : adresse jntx_…, hash de bloc, ou numéro de bloc"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <button className="btn">Rechercher</button>
      </form>

      <div className="btn-row" style={{ margin: '20px 0' }}>
        <button className={'btn ' + (tab === 'blocks' ? '' : 'btn-ghost')} onClick={() => setTab('blocks')}>Blocs</button>
        <button className={'btn ' + (tab === 'mempool' ? '' : 'btn-ghost')} onClick={() => setTab('mempool')}>Mempool ({mempool.length})</button>
        <button className={'btn ' + (tab === 'certs' ? '' : 'btn-ghost')} onClick={() => setTab('certs')}>Certifications ({certs.length})</button>
      </div>

      {tab === 'blocks' && (
        <div className="card">
          {blocks.length === 0 ? <div className="empty">pas encore de bloc au-delà du genesis</div> : (
            <table className="table">
              <thead><tr><th>#</th><th>hash</th><th>time</th><th>tx</th><th>diff</th><th>miner</th></tr></thead>
              <tbody>
                {blocks.map(b => (
                  <tr key={b.hash} style={{ cursor: 'pointer' }} onClick={() => nav(`/block/${b.index}`)}>
                    <td className="mono">#{b.index}</td>
                    <td><Shorten value={b.hash} /></td>
                    <td className="hash">{new Date(b.timestamp).toLocaleString()}</td>
                    <td>{b.transactions.length}</td>
                    <td>{b.difficulty}</td>
                    <td>{b.miner ? <Shorten value={b.miner} /> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'mempool' && (
        <div className="card">
          {mempool.length === 0 ? <div className="empty">mempool vide</div> : (
            <table className="table">
              <thead><tr><th>type</th><th>de</th><th>vers / document</th><th>montant/fee</th></tr></thead>
              <tbody>
                {mempool.map(tx => (
                  <tr key={tx.id}>
                    <td><span className={'badge ' + tx.type.toLowerCase()}>{tx.type}</span></td>
                    <td><Shorten value={tx.from} /></td>
                    <td className="hash">{tx.to ? <Shorten value={tx.to} /> : <Shorten value={tx.documentHash} />}</td>
                    <td className="mono">{tx.amount ? `${tx.amount} JNTX` : ''} · fee {tx.fee || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'certs' && (
        <div className="card">
          {certs.length === 0 ? <div className="empty">aucune certification</div> : (
            <table className="table">
              <thead><tr><th>document</th><th>hash</th><th>par</th><th>date</th><th>bloc</th></tr></thead>
              <tbody>
                {certs.map(c => (
                  <tr key={c.txId}>
                    <td>{c.documentName || '—'}</td>
                    <td><Shorten value={c.documentHash} /></td>
                    <td><Link to={`/address/${c.certifier}`}><Shorten value={c.certifier} /></Link></td>
                    <td className="hash">{new Date(c.timestamp).toLocaleString()}</td>
                    <td>{c.blockIndex != null ? <Link to={`/block/${c.blockIndex}`}>#{c.blockIndex}</Link> : <span className="badge pending">pending</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
