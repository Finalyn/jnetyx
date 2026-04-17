import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Shorten } from '../components/Shorten.jsx';

export default function Home({ info }) {
  const [blocks, setBlocks] = useState([]);
  const [certs, setCerts] = useState([]);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const [b, c] = await Promise.all([api.blocks(6, 0), api.certifications({ limit: 5 })]);
        if (!alive) return;
        setBlocks(b.blocks); setCerts(c);
      } catch {}
    };
    tick();
    const t = setInterval(tick, 5000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  return (
    <>
      <section className="hero">
        <div className="tagline">● la génétique du digital</div>
        <h1>Jnetyx — chaque document a sa signature, unique et permanente.</h1>
        <p>
          Upload n'importe quel fichier. Jnetyx en calcule l'empreinte et l'inscrit sur la blockchain. Le fichier ne quitte jamais ta machine — seule son empreinte est enregistrée. Tu peux à tout moment prouver que c'est l'original.
        </p>
        <div className="btn-row" style={{ marginTop: 22 }}>
          <Link to="/certify" className="btn">Certifier un document</Link>
          <Link to="/verify" className="btn btn-ghost">Vérifier l'authenticité</Link>
        </div>
      </section>

      <div className="grid grid-4">
        <Stat label="Hauteur" value={info?.height ?? '—'} sub={info?.headHash ? <Shorten value={info.headHash} /> : null} />
        <Stat label="Difficulté" value={info?.difficulty ?? '—'} sub="proof-of-work" />
        <Stat label="Certifications" value={info?.certifications ?? '—'} sub="documents on-chain" />
        <Stat label="Mempool" value={info?.mempool ?? '—'} sub="tx en attente" />
      </div>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <div className="card">
          <h3>Derniers blocs</h3>
          {blocks.length === 0 ? <div className="empty">aucun bloc</div> : (
            <table className="table">
              <thead><tr><th>#</th><th>hash</th><th>tx</th><th>miner</th></tr></thead>
              <tbody>
                {blocks.map(b => (
                  <tr key={b.hash}>
                    <td><Link to={`/block/${b.index}`} className="mono">#{b.index}</Link></td>
                    <td><Shorten value={b.hash} len={6} /></td>
                    <td>{b.transactions.length}</td>
                    <td>{b.miner ? <Shorten value={b.miner} len={6} /> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h3>Certifications récentes</h3>
          {certs.length === 0 ? <div className="empty">aucune certification pour l'instant</div> : (
            <table className="table">
              <thead><tr><th>document</th><th>hash</th><th>par</th></tr></thead>
              <tbody>
                {certs.map(c => (
                  <tr key={c.txId}>
                    <td className="truncate">{c.documentName || '—'}</td>
                    <td><Shorten value={c.documentHash} len={6} /></td>
                    <td><Shorten value={c.certifier} len={6} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
