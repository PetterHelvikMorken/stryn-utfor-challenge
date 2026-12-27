import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

const result = await build({
  entryPoints: ['src/game.js'],
  loader: { '.webp': 'dataurl' },
  bundle: true,
  format: 'iife',
  minify: !process.argv.includes('--debug'),
  legalComments: 'inline',
  write: false,
});
const template = await readFile('src/template.html', 'utf8');
const threeLicense = await readFile('node_modules/three/LICENSE', 'utf8');
const marker = '/* GAME_BUNDLE */';
if (template.split(marker).length !== 2) throw new Error('Expected one game bundle marker');
const bundle = (`/*!\n${threeLicense}\n*/\n` + result.outputFiles[0].text).replaceAll('</script', '<\\/script');
await writeFile('index.html', template.replace(marker, () => bundle));
