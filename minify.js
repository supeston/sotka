const fs = require('node:fs');
const path = require('node:path');
const CleanCSS = require('clean-css');
const { minify: minifyHtml } = require('html-minifier-terser');
const { minify: minifyJs } = require('terser');
const buildModels = require('./src/models');

const read = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');

async function build() {
  const css = new CleanCSS({ level: 1 }).minify(read('style.css'));
  if (css.errors.length) throw new Error(css.errors.join('\n'));
  for (const warning of css.warnings) console.warn(warning);

  const geometry = buildModels().toString('base64');
  const js = await minifyJs({
    geometry: 'const meshData = "' + geometry + '";',
    renderer: read('metal.js'),
    main: read('script.js')
  }, { toplevel: true });
  const html = await minifyHtml(read('index.html'), {
    collapseWhitespace: true,
    removeComments: true,
    minifyJS: true,
    useShortDoctype: true
  });
  for (const [file, content] of Object.entries({
    'style.css': css.styles, 'script.js': js.code, 'index.html': html
  })) {
    fs.writeFileSync(path.join(__dirname, file), content);
    console.log(file, Buffer.byteLength(content), 'bytes');
  }
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
