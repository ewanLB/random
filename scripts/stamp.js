// Names each script and stylesheet after its contents, in index.html and in sw.js, so that
// browsers fetch what changed and nothing else. Run `npm run stamp` before committing a
// change to the site; the tests fail if it was forgotten.
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');

const root = path.join(__dirname, '..');
const versioned = ['styles.css', 'theme.js', 'gacha.js', 'wheel.js'];
const plain = ['manifest.webmanifest', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'clap.m4a'];

const read = file => fs.readFileSync(path.join(root, file));
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 8);

const page = versioned.reduce(
  (html, file) => html.replace(new RegExp(`${file.replace('.', '\\.')}\\?v=[^"]*`), `${file}?v=${hash(read(file))}`),
  read('index.html').toString());

const files = ['./', ...versioned.map(file => `${file}?v=${hash(read(file))}`), ...plain];
const release = hash([page, ...[...versioned, ...plain].map(file => hash(read(file)))].join());
const worker = read('sw.js').toString()
  .replace(/const RELEASE = '.*';/, `const RELEASE = '${release}';`)
  .replace(/const FILES = \[[^\]]*\];/, `const FILES = [\n${files.map(file => `  '${file}'`).join(',\n')}\n];`);

const stale = [['index.html', page], ['sw.js', worker]].filter(([file, text]) => read(file).toString() !== text);
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error(`Out of date: ${stale.map(([file]) => file).join(', ')}. Run \`npm run stamp\`.`);
    process.exit(1);
  }
} else {
  for (const [file, text] of stale) fs.writeFileSync(path.join(root, file), text);
  console.log(`Release ${release}`);
}
