import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const env = (k, d) => process.env[k] ?? d;

export const CONFIG = {
  HTTP_PORT: Number(env('JNTX_HTTP_PORT', 9545)),
  P2P_PORT: Number(env('JNTX_P2P_PORT', 9546)),
  PEERS: (env('JNTX_PEERS', '') || '').split(',').map(s => s.trim()).filter(Boolean),
  DATA_DIR: env('JNTX_DATA_DIR', path.resolve(__dirname, '..', 'data')),
  MINER_ADDRESS: env('JNTX_MINER_ADDRESS', ''),
  AUTO_MINE: env('JNTX_AUTO_MINE', 'false') === 'true',
  GENESIS_ADDRESS: env('JNTX_GENESIS_ADDRESS', 'jntx_genesis'),
  BLOCK_REWARD: 50,
  CERT_FEE: 1,
  INITIAL_DIFFICULTY: 3,
  DIFFICULTY_ADJUST_INTERVAL: 10,
  TARGET_BLOCK_TIME_MS: 15_000,
  MAX_TXS_PER_BLOCK: 256,
  TOKEN_SYMBOL: 'JNTX',
  CHAIN_NAME: 'Jnetyx',
  CHAIN_TAGLINE: 'la génétique du digital',
};
