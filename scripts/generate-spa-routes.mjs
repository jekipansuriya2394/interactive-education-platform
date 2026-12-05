import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const indexHtml = path.join(distDir, 'index.html');

if (!fs.existsSync(indexHtml)) {
  console.warn('[postbuild] dist/index.html not found, skipping SPA route generation.');
  process.exit(0);
}

const html = fs.readFileSync(indexHtml, 'utf-8');

// Copy 404.html so any unknown path still boots the SPA on GitHub Pages
fs.writeFileSync(path.join(distDir, '404.html'), html, 'utf-8');

// Pre-generate route directories so GitHub Pages returns HTTP 200 OK instead of 404
const routes = [
  'about',
  'courses',
  'gallery',
  'blog',
  'results',
  'contact',
  'admin',
  'privacy',
  'terms',
  'admission',
  'student-corner',
  'school-education',
  'diploma-engineering',
  'degree-engineering',
  'competitive-exams',
];

for (const route of routes) {
  const routeDir = path.join(distDir, route);
  fs.mkdirSync(routeDir, { recursive: true });
  fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf-8');
}

console.log(`[postbuild] Generated 404.html and ${routes.length} HTTP-200 SPA route entrypoints in dist/.`);
