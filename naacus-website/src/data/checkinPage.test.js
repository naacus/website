const { checkinPage } = require('../../scripts/checkin-page');

const SHELL = '<!doctype html><html lang="en"><head><meta charset="utf-8"/><link rel="icon" href="/favicon.ico"/>'
  + '<meta name="theme-color" content="#000000"/><link rel="apple-touch-icon" href="/logo192.png"/>'
  + '<link href="/manifest.json" rel="manifest"><title>NAACUS | Home</title></head><body><div id="root"></div></body></html>';

test('the check-in page installs the check-in app, not the website', () => {
  const html = checkinPage(SHELL);
  expect(html).not.toMatch('/manifest.json');
  expect(html).not.toMatch('/logo192.png');
  expect(html).not.toMatch('/favicon.ico');
  expect(html).not.toMatch('#000000');
  expect(html.match(/rel="manifest"/g)).toHaveLength(1);
  expect(html).toMatch('<link rel="manifest" href="/checkin-manifest.json"/>');
  expect(html).toMatch('<link rel="apple-touch-icon" href="/icons/checkin-apple-180.png"/>');
  expect(html).toMatch('<meta name="apple-mobile-web-app-title" content="Check-in"/>');
  expect(html).toMatch('<title>NAACUS 2027 Check-in</title>');
  expect(html).toMatch('<div id="root"></div>');
});

test('the check-in page keeps the app shell\'s scripts and settings', () => {
  const html = checkinPage(SHELL.replace('</head>', '<script defer src="/static/js/main.1.js"></script></head>'));
  expect(html).toMatch('<meta charset="utf-8"/>');
  expect(html).toMatch('<script defer src="/static/js/main.1.js"></script>');
});
