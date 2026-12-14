import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();

const PAGE_ROUTES: Record<string, string> = {
  '/': path.join(PUBLIC_DIR, 'index.html'),
  '/about': path.join(PUBLIC_DIR, 'about', 'index.html'),
  '/work': path.join(PUBLIC_DIR, 'work', 'index.html'),
  '/services': path.join(PUBLIC_DIR, 'services', 'index.html'),
  '/team': path.join(PUBLIC_DIR, 'team', 'index.html'),
  '/contact': path.join(PUBLIC_DIR, 'contact', 'index.html'),
};

// Serve clean page routes without trailing-slash redirects
app.get(['/', '/about', '/about/', '/work', '/work/', '/services', '/services/', '/team', '/team/', '/contact', '/contact/'], (req: Request, res: Response) => {
  const normalized = req.path === '/' ? '/' : req.path.replace(/\/+$/, '');
  const htmlPath = PAGE_ROUTES[normalized];
  if (htmlPath && fs.existsSync(htmlPath)) {
    res.setHeader('Cache-Control', 'no-cache');
    res.type('text/html; charset=utf-8');
    res.sendFile(htmlPath);
    return;
  }
  res.status(404).send('Page not found');
});

// Serve static assets and scripts with proper caching and MIME types
app.use(
  express.static(PUBLIC_DIR, {
    index: 'index.html',
    redirect: false,
    setHeaders(res, filePath) {
      if (/\.(html|js|css)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (/\.(webp|png|jpe?g|svg|woff2?|mp4|webm)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
      if (/\.webp$/i.test(filePath)) {
        res.setHeader('Content-Type', 'image/webp');
      }
    },
  })
);

// Do not mask missing assets or scripts with HTML fallback
app.use(['/assets', '/scripts'], (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Asset not found' });
});

// Fallback for any other unknown route
app.use((_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Fire Light Films server listening on http://${HOST}:${PORT}`);
});
