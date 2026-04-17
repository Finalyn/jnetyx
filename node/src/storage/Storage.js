import fs from 'node:fs/promises';
import path from 'node:path';

export class Storage {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.chainPath = path.join(dataDir, 'chain.json');
    this.mempoolPath = path.join(dataDir, 'mempool.json');
    this.walletsPath = path.join(dataDir, 'wallets.json');
  }

  async init() {
    await fs.mkdir(this.dataDir, { recursive: true });
  }

  async _readJson(file, fallback) {
    try {
      const raw = await fs.readFile(file, 'utf8');
      return JSON.parse(raw);
    } catch (e) {
      if (e.code === 'ENOENT') return fallback;
      throw e;
    }
  }

  async _writeJsonAtomic(file, data) {
    const tmp = file + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(data), 'utf8');
    await fs.rename(tmp, file);
  }

  loadChain() { return this._readJson(this.chainPath, null); }
  saveChain(chain) { return this._writeJsonAtomic(this.chainPath, chain); }

  loadMempool() { return this._readJson(this.mempoolPath, []); }
  saveMempool(mp) { return this._writeJsonAtomic(this.mempoolPath, mp); }

  loadWallets() { return this._readJson(this.walletsPath, []); }
  saveWallets(w) { return this._writeJsonAtomic(this.walletsPath, w); }
}
