import { readFileSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const short = args[0] === '--scurt';
if (short) args.shift();
const template = new URL(short ? './pe-scurt.html' : './ghid-vizual.html', import.meta.url);
const types = {'.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.mp4':'video/mp4'};
const target = resolve(args[0] || (short ? 'RingLab-pe-scurt.html' : 'RingLab-Ghid-vizual.html'));
for (const name of ['pe-scurt.html', 'ghid-vizual.html']) {
  if (target === fileURLToPath(new URL(name, template))) {
    throw new Error('Choose a different file for the standalone copy.');
  }
}

const html = readFileSync(template, 'utf8').replace(/\b(src|data-file)="([^"]+)"/g, (_, key, name) => {
  const type = types[extname(name)];
  if (!type) throw new Error('Unsupported asset: ' + name);
  const bytes = readFileSync(new URL(name, template));
  return key + '="data:' + type + ';base64,' + bytes.toString('base64') + '"';
});
writeFileSync(target, html);
console.log(target);
