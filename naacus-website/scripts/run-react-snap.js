const fs = require('fs');
const { spawnSync } = require('child_process');

const browserCandidates = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  process.env.PROGRAMFILES && `${process.env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe`,
  process.env['PROGRAMFILES(X86)'] && `${process.env['PROGRAMFILES(X86)']}/Google/Chrome/Application/chrome.exe`,
].filter(Boolean);

// Fall back to Puppeteer's bundled Chromium when no system browser is installed.
const bundledChromium = () => {
  try {
    const candidate = require('puppeteer').executablePath();
    return candidate && fs.existsSync(candidate) ? candidate : null;
  } catch {
    return null;
  }
};

const browserPath = browserCandidates.find((candidate) => fs.existsSync(candidate)) || bundledChromium();

if (!browserPath) {
  console.warn('No Chrome/Chromium found; react-snap will use its own bundled browser.');
}

const reactSnapPath = require.resolve('react-snap/run.js');
const result = spawnSync(process.execPath, [reactSnapPath], {
  env: browserPath ? { ...process.env, PUPPETEER_EXECUTABLE_PATH: browserPath } : process.env,
  stdio: 'inherit',
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);