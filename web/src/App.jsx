import { useEffect, useState } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { api } from './api';
import Home from './pages/Home.jsx';
import Certify from './pages/Certify.jsx';
import Verify from './pages/Verify.jsx';
import Wallet from './pages/Wallet.jsx';
import Explorer from './pages/Explorer.jsx';
import Mine from './pages/Mine.jsx';
import BlockDetails from './pages/BlockDetails.jsx';
import AddressDetails from './pages/AddressDetails.jsx';

function BrandMark() {
  return (
    <span className="brand-mark">
      <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" width="28" height="28">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0a1128"/>
            <stop offset="100%" stopColor="#001f54"/>
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="12" fill="url(#bg)"/>
        <path d="M16 14 C36 22, 36 42, 48 50 M48 14 C28 22, 28 42, 16 50" stroke="#2bb7ff" strokeWidth="3" fill="none" strokeLinecap="round"/>
        <circle cx="22" cy="20" r="2" fill="#2bb7ff"/>
        <circle cx="42" cy="20" r="2" fill="#2bb7ff"/>
        <circle cx="32" cy="32" r="2" fill="#2bb7ff"/>
        <circle cx="22" cy="44" r="2" fill="#2bb7ff"/>
        <circle cx="42" cy="44" r="2" fill="#2bb7ff"/>
      </svg>
    </span>
  );
}

export default function App() {
  const [info, setInfo] = useState(null);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const data = await api.info();
        if (!alive) return;
        setInfo(data); setOnline(true);
      } catch {
        if (alive) setOnline(false);
      }
    };
    tick();
    const t = setInterval(tick, 4000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const fmt = (n) => {
    if (n == null) return '—';
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(2) + 'K';
    return n.toLocaleString('fr-FR');
  };

  return (
    <div className="app-shell">
      <div className="ticker">
        <div className="ticker-group">
          <span className="ticker-label">JNTX</span>
          <span className="ticker-value">${info?.price?.toFixed(4) ?? '—'}</span>
        </div>
        <span className="ticker-sep">·</span>
        <div className="ticker-group">
          <span className="ticker-label">Supply</span>
          <span className="ticker-value">{fmt(info?.supply)} JNTX</span>
        </div>
        <span className="ticker-sep">·</span>
        <div className="ticker-group">
          <span className="ticker-label">Market Cap</span>
          <span className="ticker-value">${fmt(info?.marketCap)}</span>
        </div>
        <span className="ticker-sep">·</span>
        <div className="ticker-group">
          <span className="ticker-label">Holders</span>
          <span className="ticker-value">{info?.holders ?? '—'}</span>
        </div>
        <span className="ticker-sep">·</span>
        <div className="ticker-group">
          <span className="ticker-label">Certifs</span>
          <span className="ticker-value">{info?.certifications ?? '—'}</span>
        </div>
      </div>
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <span>Jnetyx</span>
          <span className="brand-sub">la génétique du digital</span>
        </div>
        <nav className="nav">
          <NavLink to="/" end>Accueil</NavLink>
          <NavLink to="/certify">Certifier</NavLink>
          <NavLink to="/verify">Vérifier</NavLink>
          <NavLink to="/wallet">Wallet</NavLink>
          <NavLink to="/mine">Miner</NavLink>
          <NavLink to="/explorer">Explorateur</NavLink>
        </nav>
        <div className="node-pill" title={online ? 'nœud connecté' : 'nœud injoignable'}>
          <span className={'dot' + (online ? '' : ' off')}></span>
          {info ? <>height <b style={{ color: 'var(--text)' }}>{info.height}</b> · diff {info.difficulty}</> : 'connexion…'}
        </div>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Home info={info} />} />
          <Route path="/certify" element={<Certify />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/mine" element={<Mine />} />
          <Route path="/explorer" element={<Explorer />} />
          <Route path="/block/:ref" element={<BlockDetails />} />
          <Route path="/address/:addr" element={<AddressDetails />} />
        </Routes>
      </main>

      <div className="footer">
        Jnetyx · JNTX · la génétique du digital · {new Date().getFullYear()}
      </div>
    </div>
  );
}
