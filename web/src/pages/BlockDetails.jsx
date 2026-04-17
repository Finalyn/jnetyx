import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { Shorten } from '../components/Shorten.jsx';

export default function BlockDetails() {
  const { ref } = useParams();
  const [block, setBlock] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api.block(ref).then(setBlock).catch(e => setErr(e.message));
  }, [ref]);

  if (err) return <div className="flash err">{err}</div>;
  if (!block) return <div className="empty">chargement…</div>;

  return (
    <>
      <div className="page-header">
        <h1>Bloc #{block.index}</h1>
        <p className="hash">{block.hash}</p>
      </div>

      <div className="card">
        <h3>En-tête</h3>
        <div className="kv-row"><span className="k">index</span><span className="v">{block.index}</span></div>
        <div className="kv-row"><span className="k">timestamp</span><span className="v">{new Date(block.timestamp).toLocaleString()}</span></div>
        <div className="kv-row"><span className="k">previous</span><span className="v"><Link to={`/block/${block.previousHash}`}>{block.previousHash}</Link></span></div>
        <div className="kv-row"><span className="k">merkle root</span><span className="v">{block.merkleRoot}</span></div>
        <div className="kv-row"><span className="k">nonce</span><span className="v">{block.nonce}</span></div>
        <div className="kv-row"><span className="k">difficulté</span><span className="v">{block.difficulty}</span></div>
        <div className="kv-row"><span className="k">miner</span><span className="v">{block.miner ? <Link to={`/address/${block.miner}`}>{block.miner}</Link> : '—'}</span></div>
      </div>

      <div className="card">
        <h3>Transactions ({block.transactions.length})</h3>
        {block.transactions.length === 0 ? <div className="empty">bloc vide</div> : (
          <table className="table">
            <thead><tr><th>type</th><th>de</th><th>vers / document</th><th>amount</th><th>fee</th><th>tx id</th></tr></thead>
            <tbody>
              {block.transactions.map(tx => (
                <tr key={tx.id}>
                  <td><span className={'badge ' + tx.type.toLowerCase()}>{tx.type}</span></td>
                  <td>{tx.from ? <Link to={`/address/${tx.from}`}><Shorten value={tx.from} /></Link> : '—'}</td>
                  <td className="hash">{tx.to ? <Link to={`/address/${tx.to}`}><Shorten value={tx.to} /></Link> : tx.documentHash ? <Shorten value={tx.documentHash} /> : '—'}</td>
                  <td className="mono">{tx.amount || 0}</td>
                  <td className="mono">{tx.fee || 0}</td>
                  <td><Shorten value={tx.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
