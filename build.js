import { build } from "esbuild";
import fs from "node:fs";
const result = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  write: false,
  loader: { ".png": "dataurl", ".webp": "dataurl" },
  legalComments: "inline",
  banner: { js: "/*! " + fs.readFileSync("THREE-LICENSE.txt", "utf8") + " */" },
});
const page = fs.readFileSync("index.html", "utf8");
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync(
  "dist/Gorgorath-HD.html",
  page.replace(
    '<script type="module" src="./src/main.js"></script>',
    () =>
      "<script>" +
      result.outputFiles[0].text.replaceAll("</script", "<\\/script") +
      "</script>",
  ),
);
