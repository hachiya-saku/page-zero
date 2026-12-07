import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import path from 'node:path';

const privateArchive = path.resolve(process.env.PAGE_ZERO_ARCHIVE || 'content').replaceAll('\\', '/');

export default defineConfig({
  output: 'static',
  vite: { server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', privateArchive + '/**'] } } },
  integrations: [react(), mdx()],
  devToolbar: { enabled: false },
});
