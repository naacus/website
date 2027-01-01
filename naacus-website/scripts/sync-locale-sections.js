const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const LOCALES = ['en', 'fr'];
const bootstrapMode = process.argv.includes('--bootstrap');
const PAGE_GROUPS = [
  {
    fileName: 'website-shell.json',
    sections: ['cookies', 'announcement', 'header', 'footer', 'backToTop', 'search', 'chat', 'notFound', 'meta'],
  },
  {
    fileName: 'home-page.json',
    sections: ['hero', 'heroButtons', 'conference2027', 'mission', 'whyJoin', 'homeMinistries', 'homeEvents', 'memberBenefits', 'testimonials', 'contact'],
  },
  {
    fileName: 'convention-2027.json',
    sections: ['convention2027Page', 'registration2027', 'checkin2027', 'today2027', 'worship2027'],
  },
  {
    fileName: 'about-leadership.json',
    sections: ['about', 'whatWeDo', 'whoWeServe', 'objectives', 'leadership'],
  },
  {
    fileName: 'ministries-programs.json',
    sections: ['ministries', 'programs'],
  },
  {
    fileName: 'events-prayer-library.json',
    sections: ['events', 'naacus2025', 'prayerLibrary'],
  },
  {
    fileName: 'membership-volunteer-giving.json',
    sections: ['membership', 'volunteer', 'donation', 'outreach', 'forms'],
  },
  {
    fileName: 'resources-newsletters-support.json',
    sections: ['resourcesPage', 'newsletters', 'newsletterSignup', 'newsletterPages', 'faq', 'feedback'],
  },
];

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

function removeDirIfExists(dirPath) {
  if (fs.existsSync(dirPath)) {
    fs.rmSync(dirPath, { recursive: true, force: true });
  }
}

function bootstrapLocale(sourceDir, outputDir) {
  const translationPath = path.join(outputDir, 'translation.json');
  const pagesDir = sourceDir;
  const translation = readJson(translationPath);

  ensureDir(pagesDir);

  PAGE_GROUPS.forEach(({ fileName, sections }) => {
    const pagePath = path.join(pagesDir, fileName);
    if (!fs.existsSync(pagePath)) {
      const pageData = {};
      sections.forEach((sectionName) => {
        if (Object.prototype.hasOwnProperty.call(translation, sectionName)) {
          pageData[sectionName] = translation[sectionName];
        }
      });
      writeJson(pagePath, pageData);
    }
  });
}

function syncLocale(sourceDir, outputDir) {
  const translationPath = path.join(outputDir, 'translation.json');
  const pagesDir = sourceDir;

  if (!fs.existsSync(pagesDir)) {
    throw new Error(`Missing pages directory: ${pagesDir}`);
  }

  const pageFiles = fs
    .readdirSync(pagesDir)
    .filter((fileName) => fileName.endsWith('.json'))
    .sort();

  if (pageFiles.length === 0) {
    throw new Error(`No page files found in ${pagesDir}`);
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
  if (bootstrapMode) {
    bootstrapLocale(sourceDir, outputDir);
    removeDirIfExists(path.join(sourceDir, 'sections'));
  }
  syncLocale(sourceDir, outputDir);
});
