import { useEffect, useState } from 'react';
import { api } from '../api';
import { loadWallet } from '../wallet';
import { Shorten } from '../components/Shorten.jsx';

export default function Mine() {
  const [wallet, setWallet] = useState(null);
  const [status, setStatus] = useState({ mining: false, lastBlock: null, minerAddress: null });
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(null);

  useEffect(() => { setWallet(loadWallet()); }, []);

  async function tick() {
    try {
      const [s, i] = await Promise.all([api.mineStatus(), api.info()]);
      setStatus(s); setInfo(i);
    } catch {}
  }

  useEffect(() => {
    tick();
    const t = setInterval(tick, 2000);
    return () => clearInterval(t);
  }, []);

  async function mineOnce() {
    if (!wallet) return setFlash({ kind: 'err', msg: 'Crée un wallet d\'abord pour recevoir la récompense.' });
    setBusy(true); setFlash(null);
    try {
      const r = await api.mine(wallet.address);
      setFlash({ kind: 'ok', msg: `Bloc #${r.block.index} miné en ${r.durationMs}ms — +${r.block.transactions.find(t => t.type === 'COINBASE')?.amount || 0} JNTX` });
    } catch (e) { setFlash({ kind: 'err', msg: e.message }); }
    finally { setBusy(false); }
  }

  async function toggleAuto() {
    if (!wallet) return setFlash({ kind: 'err', msg: 'Crée un wallet d\'abord.' });
    setBusy(true); setFlash(null);
    try {
      if (status.mining) await api.mineStop();
      else await api.mineStart(wallet.address);
      await tick();
    } catch (e) { setFlash({ kind: 'err', msg: e.message }); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-header">
        <h1>Miner des JNTX</h1>
        <p>Lance le minage sur le nœud local. Chaque bloc trouvé te rapporte des JNTX + les frais des transactions qu'il embarque.</p>
      </div>

      {flash && <div className={'flash ' + flash.kind}>{flash.msg}</div>}

      <div className="grid grid-4">
        <Stat label="Difficulté actuelle" value={info?.difficulty ?? '—'} sub={`preuve en ${info?.difficulty ?? '?'} zéros`} />
        <Stat label="Récompense/bloc" value={`${info?.blockReward ?? 50} JNTX`} sub="+ frais" />
        <Stat label="Mempool" value={info?.mempool ?? '—'} sub="tx à embarquer" />
        <Stat label="État miner" value={status.mining ? 'actif' : 'arrêté'} sub={status.mining ? <><span className="pulse" /> en calcul…</> : 'cliquer pour démarrer'} />
      </div>

      <div className="card">
        <h3>Contrôle</h3>
        {wallet ? (
          <>
            <div className="kv-row"><span className="k">adresse miner</span><span className="v">{wallet.address}</span></div>
            <div className="btn-row" style={{ marginTop: 16 }}>
              <button className="btn" onClick={mineOnce} disabled={busy || status.mining}>Miner un bloc</button>
              <button className="btn btn-ghost" onClick={toggleAuto} disabled={busy}>
                {status.mining ? 'Arrêter le minage continu' : 'Démarrer le minage continu'}
              </button>
            </div>
          </>
        ) : (
          <div className="empty">Crée ou importe un wallet pour miner (onglet Wallet).</div>
        )}
      </div>

      {status.lastBlock && (
        <div className="card">
          <h3>Dernier bloc miné</h3>
          <div className="kv-row"><span className="k">index</span><span className="v">#{status.lastBlock.index}</span></div>
          <div className="kv-row"><span className="k">hash</span><span className="v">{status.lastBlock.hash}</span></div>
          <div className="kv-row"><span className="k">durée</span><span className="v">{status.lastBlock.durationMs} ms</span></div>
        </div>
      )}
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
