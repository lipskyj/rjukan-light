// A local copy of the board server (netlify/functions/board.mjs) with an in-memory store, for tests that must not touch the
// team's real store. node tools/board-local.mjs <port>   (it runs until killed)
import http from 'node:http';
import { handle } from '../netlify/functions/board.mjs';
const port = +(process.argv[2] || 5311), mem = new Map();
const store = {
  get: async (k, o) => (mem.has(k) ? (o?.type === 'json' ? JSON.parse(mem.get(k)) : mem.get(k)) : null),
  set: async (k, v) => { mem.set(k, v); }, setJSON: async (k, v) => { mem.set(k, JSON.stringify(v)); }, delete: async k => { mem.delete(k); },
  list: async ({ prefix }) => ({ blobs: [...mem.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }),
};
http.createServer(async (rq, rs) => {
  try {
    const chunks = []; for await (const c of rq) chunks.push(c);
    const h = Object.fromEntries(Object.entries(rq.headers).filter(([k]) => !['host', 'connection', 'content-length', 'transfer-encoding'].includes(k)));
    const res = await handle(new Request(`http://127.0.0.1:${port}${rq.url}`, { method: rq.method, headers: h, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : Buffer.concat(chunks) }), store);
    rs.writeHead(res.status, Object.fromEntries(res.headers)); rs.end(Buffer.from(await res.arrayBuffer()));
  } catch (e) { console.error('board-local', e.message); rs.writeHead(500); rs.end(); }
}).listen(port, () => console.log('board-local on ' + port));
