// A graph service on this machine, without a database: the real Worker code answers from the stand-in database of
// the tests, loaded with the real records of data/ by the real sync. It is for building and testing the Connections
// explorer. Nothing here touches Cloudflare or the Aura instance.
//
// The stand-in was written for small test sets: it adds a relationship in a time that grows with the number of
// relationships. So this tool loads the most important records only (--nodes, 25,000 without the option), in the
// order of the projection: the same order in which the real sync leaves records out when the graph is too large.
//
//   node tools/dev/graph-local.mjs [--port 8787] [--nodes 25000]
//   node tools/dev/serve.mjs --dist dist --graph http://127.0.0.1:8787
import { createServer } from 'node:http';
import { graphService } from './graph-service.mjs';

function portOf(argv) {
  const i = argv.indexOf('--port');
  const n = i >= 0 ? Number(argv[i + 1]) : 8787;
  if (!Number.isInteger(n) || n < 1024 || n > 65535) throw new Error('--port must be a number from 1024 to 65535');
  return n;
}

function nodesOf(argv) {
  const i = argv.indexOf('--nodes');
  const n = i >= 0 ? Number(argv[i + 1]) : 25_000;
  if (!Number.isInteger(n) || n < 100) throw new Error('--nodes must be a whole number of at least 100');
  return n;
}

const port = portOf(process.argv.slice(2));
const began = Date.now();
const service = await graphService(nodesOf(process.argv.slice(2)));
console.log(`Loaded ${service.want.nodes.length} nodes and ${service.want.rels.length} relationships in ${((Date.now() - began) / 1000).toFixed(1)} s.`);

createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
    const answer = await service.answer(new Request(`http://127.0.0.1:${port}${req.url ?? '/'}`, { method: req.method, headers }));
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(Buffer.from(await answer.arrayBuffer()));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(String(error instanceof Error ? error.message : error));
  }
}).listen(port, '127.0.0.1', () => console.log(`The graph service of this machine answers at http://127.0.0.1:${port}/api/graph/health`));
