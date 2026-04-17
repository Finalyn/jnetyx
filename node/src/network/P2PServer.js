import { WebSocketServer, WebSocket } from 'ws';
import { Transaction } from '../blockchain/Transaction.js';
import { Block } from '../blockchain/Block.js';

export const MSG = Object.freeze({
  HELLO: 'HELLO',
  QUERY_CHAIN: 'QUERY_CHAIN',
  CHAIN: 'CHAIN',
  NEW_BLOCK: 'NEW_BLOCK',
  NEW_TX: 'NEW_TX',
  QUERY_MEMPOOL: 'QUERY_MEMPOOL',
  MEMPOOL: 'MEMPOOL',
  PEERS: 'PEERS',
});

export class P2PServer {
  constructor({ blockchain, port, seedPeers = [] }) {
    this.blockchain = blockchain;
    this.port = port;
    this.seedPeers = seedPeers;
    this.sockets = new Set();
    this.peerUrls = new Set();

    blockchain.on('block', (block, meta = {}) => {
      if (meta.broadcast !== false) this.broadcast({ type: MSG.NEW_BLOCK, payload: block.toJSON() });
    });
    blockchain.on('transaction', (tx) => {
      this.broadcast({ type: MSG.NEW_TX, payload: tx.toJSON() });
    });
  }

  start() {
    this.server = new WebSocketServer({ port: this.port });
    this.server.on('connection', (ws, req) => {
      const addr = `${req.socket.remoteAddress}:${req.socket.remotePort}`;
      console.log(`[p2p] peer connected ${addr}`);
      this._attachSocket(ws);
    });
    console.log(`[p2p] listening on ws://0.0.0.0:${this.port}`);
    for (const url of this.seedPeers) this.connectTo(url);
  }

  connectTo(url) {
    if (this.peerUrls.has(url)) return;
    this.peerUrls.add(url);
    try {
      const ws = new WebSocket(url);
      ws.on('open', () => {
        console.log(`[p2p] connected -> ${url}`);
        this._attachSocket(ws, url);
      });
      ws.on('error', (e) => {
        console.warn(`[p2p] peer error ${url}: ${e.message}`);
        this.peerUrls.delete(url);
      });
    } catch (e) {
      console.warn(`[p2p] failed to dial ${url}: ${e.message}`);
      this.peerUrls.delete(url);
    }
  }

  _attachSocket(ws, url = null) {
    this.sockets.add(ws);
    ws.on('message', (raw) => this._onMessage(ws, raw));
    ws.on('close', () => {
      this.sockets.delete(ws);
      if (url) this.peerUrls.delete(url);
    });
    ws.on('error', () => {});
    this._send(ws, { type: MSG.HELLO, payload: { height: this.blockchain.height } });
    this._send(ws, { type: MSG.QUERY_CHAIN });
    this._send(ws, { type: MSG.QUERY_MEMPOOL });
  }

  async _onMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const { type, payload } = msg;
    try {
      switch (type) {
        case MSG.HELLO:
          break;
        case MSG.QUERY_CHAIN:
          this._send(ws, { type: MSG.CHAIN, payload: this.blockchain.chain.map(b => b.toJSON()) });
          break;
        case MSG.CHAIN:
          if (Array.isArray(payload) && payload.length > this.blockchain.chain.length) {
            const result = await this.blockchain.replaceChain(payload);
            if (result.replaced) console.log(`[p2p] chain replaced -> height ${result.to}`);
          }
          break;
        case MSG.NEW_BLOCK: {
          const block = Block.fromJSON(payload);
          if (block.index === this.blockchain.height + 1 && block.previousHash === this.blockchain.head.hash) {
            try {
              await this.blockchain.addBlock(block, { broadcast: false });
              console.log(`[p2p] accepted block ${block.index}`);
              this.broadcast({ type: MSG.NEW_BLOCK, payload: block.toJSON() }, ws);
            } catch (e) {
              console.warn(`[p2p] reject block: ${e.message}`);
            }
          } else if (block.index > this.blockchain.height) {
            this._send(ws, { type: MSG.QUERY_CHAIN });
          }
          break;
        }
        case MSG.NEW_TX: {
          const tx = Transaction.fromJSON(payload);
          try {
            const added = await this.blockchain.addTransaction(tx);
            if (added) this.broadcast({ type: MSG.NEW_TX, payload: tx.toJSON() }, ws);
          } catch {}
          break;
        }
        case MSG.QUERY_MEMPOOL:
          this._send(ws, {
            type: MSG.MEMPOOL,
            payload: [...this.blockchain.mempool.values()].map(t => t.toJSON()),
          });
          break;
        case MSG.MEMPOOL:
          if (Array.isArray(payload)) {
            for (const raw of payload) {
              try { await this.blockchain.addTransaction(Transaction.fromJSON(raw)); } catch {}
            }
          }
          break;
      }
    } catch (e) {
      console.warn(`[p2p] message error: ${e.message}`);
    }
  }

  _send(ws, msg) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }

  broadcast(msg, except = null) {
    for (const ws of this.sockets) {
      if (ws === except) continue;
      this._send(ws, msg);
    }
  }

  peerInfo() {
    return { peers: this.sockets.size, seed: [...this.peerUrls] };
  }
}
