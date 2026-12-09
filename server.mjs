// Serveur du site : dossier public/, recherche d'un personnage sur l'armurerie et données partagées de la guilde.
// Par défaut il n'écoute que cet ordinateur. Pour la guilde : HOST=0.0.0.0 (voir le README, section « Guilde »).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lookup } from './scripts/lib/armory.mjs';
import { accessCode, guildHandler, openStore, sameCode } from './scripts/lib/guild.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, 'public');
const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || '127.0.0.1';
const shared = HOST !== '127.0.0.1' && HOST !== 'localhost';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
};

const DATA = process.env.GUILD_DIR || path.join(HERE, 'data');
const code = await accessCode(path.join(DATA, 'guild-code.txt'), process.env.GUILD_CODE);
const store = await openStore(path.join(DATA, 'guild.json'));
const guild = guildHandler({ store, code, lookup, name: process.env.GUILD_NAME || 'Ma guilde' });

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (await guild(req, res, url)) return;
    // Recherche d'un personnage sur l'armurerie : le navigateur ne peut pas lire ce site directement.
    // Quand le site est partagé, elle demande le code de la guilde pour ne pas servir d'intermédiaire à tout le monde.
    if (url.pathname === '/lookup/character' && req.method === 'GET') {
      const reply = (status, body) => {
        res.writeHead(status, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(body));
      };
      if (shared && !sameCode(req.headers['x-guild-code'] ?? '', code)) {
        reply(401, { error: 'Entre le code de la guilde (page Guilde) pour chercher un personnage.' });
        return;
      }
      try {
        const { searchParams: q } = url;
        reply(200, await lookup(q.get('region'), q.get('mode'), q.get('name')));
      } catch (e) {
        reply(e.status || 502, { error: e.message });
      }
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    const file = path.join(ROOT, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    if (!file.startsWith(ROOT + path.sep)) throw new Error('hors du dossier public');
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      // Après « npm run update », le navigateur doit relire les fichiers.
      'Cache-Control': 'no-cache',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Introuvable');
  }
}).listen(PORT, HOST, () => {
  console.log(`http://localhost:${PORT}`);
  console.log(`Code de la guilde : ${code}${shared ? '' : '  (le site n’écoute que cet ordinateur ; voir le README pour le partager)'}`);
});
