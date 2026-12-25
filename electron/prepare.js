// Kopiert die Webseite nach app/ und ersetzt die Online-Ressourcen (Plotly,
// Google Fonts) durch lokale Kopien, damit die Desktop-App offline läuft.
// Die Webseite selbst bleibt unverändert.
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const app = path.join(root, "app");
const modules = path.join(root, "node_modules");

const FONTS = [
  ["ibm-plex-sans", [300, 400, 500, 600]],
  ["ibm-plex-mono", [400, 500]],
];

function replaceOnce(html, pattern, replacement) {
  if (!pattern.test(html)) {
    throw new Error(`index.html: ${pattern} nicht gefunden, electron/prepare.js anpassen`);
  }
  return html.replace(pattern, replacement);
}

module.exports = function prepare() {
  fs.rmSync(app, { recursive: true, force: true });
  const vendor = path.join(app, "vendor");
  fs.mkdirSync(vendor, { recursive: true });

  for (const dir of ["scripts", "style"]) {
    fs.cpSync(path.join(root, dir), path.join(app, dir), { recursive: true });
  }
  fs.copyFileSync(path.join(root, "LICENSE"), path.join(app, "LICENSE"));

  const plotly = path.join(modules, "plotly.js-dist-min");
  fs.copyFileSync(path.join(plotly, "plotly.min.js"), path.join(vendor, "plotly.min.js"));

  let fontCss = "";
  for (const [name, weights] of FONTS) {
    const source = path.join(modules, "@fontsource", name);
    fs.mkdirSync(path.join(vendor, name, "files"), { recursive: true });
    fs.copyFileSync(path.join(source, "LICENSE"), path.join(vendor, name, "LICENSE"));
    for (const weight of weights) {
      const css = fs.readFileSync(path.join(source, `${weight}.css`), "utf8");
      fontCss += css
        .replace(/url\(\.\/files\/([^)]+)\)/g, (_, file) => {
          fs.copyFileSync(path.join(source, "files", file), path.join(vendor, name, "files", file));
          return `url(./${name}/files/${file})`;
        });
    }
  }
  fs.writeFileSync(path.join(vendor, "fonts.css"), fontCss);

  let html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  html = html.replace(/[ \t]*<link rel="preconnect"[^>]*>\r?\n/g, "");
  html = replaceOnce(html, /<link href="https:\/\/fonts\.googleapis\.com[^>]*>/,
    '<link href="./vendor/fonts.css" rel="stylesheet">');
  html = replaceOnce(html, /<script src=['"]https:\/\/cdn\.plot\.ly\/[^>]*><\/script>/,
    '<script src="./vendor/plotly.min.js"></script>\n\t<script src="./dialogs.js"></script>');
  if (/(?:src|href)=['"]https?:/.test(html)) {
    throw new Error("index.html lädt weitere Online-Ressourcen, electron/prepare.js anpassen");
  }
  fs.writeFileSync(path.join(app, "index.html"), html);
  fs.copyFileSync(path.join(__dirname, "dialogs.js"), path.join(app, "dialogs.js"));
};
