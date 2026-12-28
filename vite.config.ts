import { readFileSync, readdirSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Versão em um arquivo só (npm run build -- --mode single): modelos e fontes vão embutidos no HTML. */
function singleFile(): Plugin {
  return {
    name: 'arquivo-unico',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName === 'index.html');
      if (!html || html.type !== 'asset') return;
      let js = '', css = '';
      for (const [k, f] of Object.entries(bundle)) {
        if (f.type === 'chunk') { js += f.code; delete bundle[k]; }
        else if (k.endsWith('.css')) { css += f.source; delete bundle[k]; }
      }
      const assets = Object.fromEntries(readdirSync('public/assets').filter((f) => f.endsWith('.glb')).map((f) => [f, readFileSync(`public/assets/${f}`).toString('base64')]));
      const page = String(html.source).replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link rel="(stylesheet|manifest|modulepreload|icon|apple-touch-icon)"[^>]*>/g, '')
        .replace('</head>', () => `<style>${css}</style></head>`)
        .replace('</body>', () => `<script>window.__ASSETS=${JSON.stringify(assets)}</script><script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body>`);
      html.source = page;
    },
  };
}

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  // Dentro do APK os arquivos já estão no aparelho, então não há cache offline para instalar.
  const app = mode === 'app';
  return {
    base: './',
    define: { __DEBUG__: JSON.stringify(mode === 'development' || mode === 'e2e') },
    plugins: [
      preact(),
      ...(single ? [singleFile()] : app ? [] : [VitePWA({
        registerType: 'autoUpdate',
        workbox: { globPatterns: ['**/*.{js,css,html,glb,woff2,svg,png}'], maximumFileSizeToCacheInBytes: 8e6,
          // Estas roupas e pessoas, o cenário do Patamar e o antigo ficam fora do primeiro download e são guardados quando chegam.
          globIgnores: ['**/{guarda,espadachim,mago2,assassino2,guardiao2,lamina2,ceifador2,mago3,assassino3,guardiao3,lamina3,ceifador3,cinzas,costelas,treino,esquecido,bento,zita,tome,colono,besteiro,ossario,lanceiro,acolita,portaosso,catraca,marga,crianca,aurel,othon,armas2,ossos,dungeon,patamar,knight,barbarian,mage,rogue,rogue_hooded,skeleton_minion,skeleton_rogue}.glb'], runtimeCaching: [{ urlPattern: /(guarda|espadachim|mago2|assassino2|guardiao2|lamina2|ceifador2|mago3|assassino3|guardiao3|lamina3|ceifador3|cinzas|costelas|treino|esquecido|bento|zita|tome|colono|besteiro|ossario|lanceiro|acolita|portaosso|catraca|marga|crianca|aurel|othon|armas2|ossos|dungeon|patamar|knight|barbarian|mage|rogue|rogue_hooded|skeleton_minion|skeleton_rogue)\.glb$/, handler: 'StaleWhileRevalidate' }] },
        manifest: {
          name: 'SoulsLike-Web — Laboratório das Torres', short_name: 'Torres Lab', lang: 'pt-BR', description: 'Soulslike 3D no navegador.',
          display: 'fullscreen', orientation: 'landscape', background_color: '#17131F', theme_color: '#17131F',
          icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
        },
      })]),
    ],
    publicDir: single ? false : 'public',
    build: { target: 'es2022', outDir: single ? 'dist-single' : app ? 'dist-app' : 'dist', assetsInlineLimit: single ? 1e8 : 4096, chunkSizeWarningLimit: 6000, cssCodeSplit: !single },
  };
});
