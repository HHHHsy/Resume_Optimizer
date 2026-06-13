// 下载中文字体文件到 public/fonts/
// 用法：npm run fonts:download
const fs = require("fs");
const path = require("path");
const https = require("https");

const FONTS_DIR = path.join(__dirname, "..", "public", "fonts");

const FILES = [
  {
    name: "NotoSansSC-Regular.otf",
    url: "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf",
  },
  {
    name: "NotoSansSC-Bold.otf",
    url: "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Bold.otf",
  },
];

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode >= 400) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }
        res.pipe(file);
        file.on("finish", () => {
          file.close();
          resolve();
        });
      })
      .on("error", reject);
  });
}

(async () => {
  fs.mkdirSync(FONTS_DIR, { recursive: true });

  for (const { name, url } of FILES) {
    const dest = path.join(FONTS_DIR, name);
    console.log(`Downloading ${name}...`);
    try {
      await download(url, dest);
      console.log(`  Done (${(fs.statSync(dest).size / 1024 / 1024).toFixed(1)} MB)`);
    } catch (err) {
      console.error(`  Failed: ${err.message}`);
      process.exit(1);
    }
  }

  console.log("All fonts downloaded.");
})();
