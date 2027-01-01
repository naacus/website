const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const LOCALES = ['en', 'fr'];

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to parse JSON at ${filePath}: ${message}`);
  }
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function syncLocale(sourceDir, outputDir) {
  const translationPath = path.join(outputDir, 'translation.json');
  const pagesDir = sourceDir;

  if (!fs.existsSync(pagesDir)) {
    throw new Error(`Missing locale source directory: ${pagesDir}`);
  }

  const pageFiles = fs
    .readdirSync(pagesDir)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort();

  if (pageFiles.length === 0) {
    throw new Error(`No locale source files found in ${pagesDir}`);
  }

  const merged = {};

  pageFiles.forEach((fileName) => {
    const pagePath = path.join(pagesDir, fileName);
    const pageData = readJson(pagePath);

    Object.entries(pageData).forEach(([sectionName, sectionValue]) => {
      if (Object.prototype.hasOwnProperty.call(merged, sectionName)) {
        throw new Error(`Duplicate section ${sectionName} found while reading ${pagePath}`);
      }
      merged[sectionName] = sectionValue;
    });
  });

  writeJson(translationPath, merged);
}

// Sources: locales/{en,fr}/*.json (edit these). Output: public/locales/{en,fr}/translation.json,
// generated before start, build and test, and not kept in git.
LOCALES.forEach((locale) => {
  const sourceDir = path.join(ROOT_DIR, 'locales', locale);
  const outputDir = path.join(ROOT_DIR, 'public', 'locales', locale);
  ensureDir(outputDir);
  syncLocale(sourceDir, outputDir);
});
