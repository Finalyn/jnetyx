import { CONFIG } from './config.js';
import { Storage } from './storage/Storage.js';
import { Blockchain } from './blockchain/Blockchain.js';
import { P2PServer } from './network/P2PServer.js';
import { createApiServer } from './api/server.js';
import { Miner } from './miner.js';

async function main() {
  const banner = `
     ██╗███╗   ██╗███████╗████████╗██╗   ██╗██╗  ██╗
     ██║████╗  ██║██╔════╝╚══██╔══╝╚██╗ ██╔╝╚██╗██╔╝
     ██║██╔██╗ ██║█████╗     ██║    ╚████╔╝  ╚███╔╝
██   ██║██║╚██╗██║██╔══╝     ██║     ╚██╔╝   ██╔██╗
╚█████╔╝██║ ╚████║███████╗   ██║      ██║   ██╔╝ ██╗
 ╚════╝ ╚═╝  ╚═══╝╚══════╝   ╚═╝      ╚═╝   ╚═╝  ╚═╝
          ${CONFIG.CHAIN_TAGLINE} · token ${CONFIG.TOKEN_SYMBOL}
`;
  console.log(banner);

  const storage = new Storage(CONFIG.DATA_DIR);
  await storage.init();

  const blockchain = new Blockchain(storage);
  await blockchain.init();
  console.log(`[chain] height ${blockchain.height} head ${blockchain.head.hash.slice(0, 12)}... mempool ${blockchain.mempool.size}`);

  const p2p = new P2PServer({ blockchain, port: CONFIG.P2P_PORT, seedPeers: CONFIG.PEERS });
  p2p.start();

  const miner = new Miner(blockchain);

  const app = createApiServer({ blockchain, p2p, miner });
  app.listen(CONFIG.HTTP_PORT, () => {
    console.log(`[api] http://localhost:${CONFIG.HTTP_PORT}`);
  });

  if (CONFIG.AUTO_MINE && CONFIG.MINER_ADDRESS) {
    console.log(`[miner] auto-mine ON for ${CONFIG.MINER_ADDRESS}`);
    miner.start(CONFIG.MINER_ADDRESS);
  }

  const shutdown = (sig) => {
    console.log(`\n[node] ${sig} received, stopping`);
    miner.stop();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch(e => {
  console.error('fatal:', e);
  process.exit(1);
});
