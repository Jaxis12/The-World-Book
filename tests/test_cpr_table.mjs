// node tests/test_cpr_table.mjs   Cyberpunk RED on the live table as it runs online: a real sheet and an enemy out of the book, and a fight that starts. The checks are in test_table_online.mjs.
import fs from 'node:fs';
if (!fs.existsSync(new URL('../personal/books/cyberpunkred/pack/cyberpunkred-core-1.pack.json', import.meta.url))) { console.log('ok    skipped: the private book isn\u2019t here'); process.exit(0); }
process.argv[2] = 'cyberpunk'; process.env.TABLE_PORT = '8981';      // its own port: the same checks may be running beside it
await import('./test_table_online.mjs');
