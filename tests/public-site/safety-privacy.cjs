// Privacy, JavaScript-disabled and public-safety checks. Run like regression.cjs:
//   node safety-privacy.cjs <path-to-playwright> (local preview server on port 4173)
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { before, after, test } = require('node:test');

const modulePath = process.argv[2];
const { chromium } = require(modulePath ? path.resolve(modulePath) : 'playwright');
const origin = 'http://127.0.0.1:4173';
const root = path.resolve(__dirname, '..', '..');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => browser?.close());

// Returns the names of metadata blocks found in a JPEG or PNG. Orientation-only EXIF is allowed.
function metadata(file) {
  const b = readFileSync(path.join(root, file));
  const found = [];
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
      const m = b[i + 1], len = b.readUInt16BE(i + 2), body = b.subarray(i + 4, i + 2 + len);
      if (m === 0xe1 && body.subarray(0, 4).toString() === 'Exif') {
        const little = body.subarray(6, 8).toString() === 'II';
        const u16 = o => little ? body.readUInt16LE(o) : body.readUInt16BE(o);
        const u32 = o => little ? body.readUInt32LE(o) : body.readUInt32BE(o);
        const ifd = 6 + u32(10);
        const tags = Array.from({ length: u16(ifd) }, (_, k) => u16(ifd + 2 + 12 * k));
        if (tags.some(t => t !== 0x0112) || len > 40) found.push('EXIF');
      } else if (m === 0xe1) found.push('XMP');
      else if (m === 0xed) found.push('IPTC');
      else if (m === 0xfe) found.push('COMMENT');
      i += 2 + len;
    }
  } else if (b.subarray(1, 4).toString() === 'PNG') {
    let i = 8;
    while (i < b.length) {
      const kind = b.subarray(i + 4, i + 8).toString();
      if (['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME'].includes(kind)) found.push(kind);
      i += 12 + b.readUInt32BE(i);
    }
  }
  return found;
}

test('Deployable images carry no location or camera metadata', () => {
  const files = execFileSync('git', ['ls-files', 'assets', 'favicon.svg'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(f => /\.(jpe?g|png)$/i.test(f));
  assert.ok(files.length > 25);
  const raw = f => { const b = readFileSync(path.join(root, f)); // metadata or embedded images anywhere in the bytes
    return ['ns.adobe.com/xap', 'GPSVersion', 'MPF\0', 'Photoshop 3.0'].filter(m => b.includes(m))
      .concat(/\.jpe?g$/i.test(f) && b.toString('latin1').split('\xff\xd8\xff').length > 2 ? ['EMBEDDED-IMAGE'] : []); };
  const bad = files.map(f => [f, [...metadata(f), ...raw(f)]]).filter(([, m]) => m.length);
  assert.deepEqual(bad, []);
});

test('Raw originals folder is excluded from deployment', () => {
  const lines = readFileSync(path.join(root, '.vercelignore'), 'utf8').split('\n').map(l => l.trim());
  assert.ok(lines.includes('/Images/'));
});

async function noScript(run) {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  await context.route(u => new URL(u).origin !== origin, r => r.abort()); // keep tests offline and deterministic
  try { await run(await context.newPage()); } finally { await context.close(); }
}
const visible = (page, selector) => page.locator(selector).first().isVisible();

for (const route of ['/', '/about', '/apply', '/contact', '/partner']) {
  test(`Without JavaScript the loading screen does not cover ${route}`, () => noScript(async page => {
    await page.goto(origin + route);
    assert.equal(await visible(page, '.page-loader'), false);
    assert.equal(await visible(page, 'main h1, main h2'), true);
  }));
}

test('Without JavaScript the found-animal page shows people-first and every jurisdiction', () => noScript(async page => {
  await page.goto(origin + '/i-found-a-cat');
  assert.equal(await visible(page, '#people-first'), true);
  for (const panel of ['houston', 'harris', 'other'])
    assert.equal(await visible(page, `[data-jurisdiction-panel="${panel}"]`), true, panel);
  assert.ok(await page.locator('#people-first a[href="tel:911"]').isVisible());
  for (const id of ['cat-and-kitten-guidance', 'dog-guidance', 'wildlife-guidance'])
    assert.equal(await visible(page, '#' + id), true, id);
}));

test('Found-animal safety wording covers bites, rabies, wildlife, children, traffic, property and claimants', () => noScript(async page => {
  await page.goto(origin + '/i-found-a-cat');
  const text = (await page.locator('#people-first').innerText()).replace(/\s+/g, ' ');
  for (const re of [/911/, /soap and water for 15 minutes/, /rabies/, /bat/i, /reported/, /311/, /281-999-3191/,
    /Children .*adult/, /road or stop traffic/, /private property/, /proof, meet in a public place/])
    assert.match(text, re);
  const wildlife = (await page.locator('#wildlife-guidance').innerText()).replace(/\s+/g, ' ');
  assert.match(wildlife, /Do not touch, handle, feed, or transport wildlife/);
  assert.match(wildlife, /permit/);
}));

test('Concern page has no form and links the official agencies', () => noScript(async page => {
  await page.goto(origin + '/report-concern');
  assert.equal(await page.locator('form, textarea, [data-preview-form]').count(), 0);
  for (const href of ['tel:911', 'tel:311', 'tel:+17138843131', 'tel:+18329277297', 'tel:+12819993191'])
    assert.ok(await page.locator(`a[href="${href}"]`).count() > 0, href);
  assert.match(await page.locator('main').innerText(), /does not receive or monitor reports/i);
}));

test('Animal submission page is clearly a preview and shows emergency numbers without JavaScript', () => noScript(async page => {
  await page.goto(origin + '/submit-animal');
  const text = await page.locator('main').innerText();
  assert.match(text, /not accepting animal submissions yet/i);
  assert.ok(await page.locator('a[href="tel:911"]').first().isVisible());
  assert.equal(await visible(page, '[data-urgent-guidance]'), true);
}));

for (const route of ['/apply', '/contact', '/create-account', '/customers', '/foster', '/login', '/partner', '/submit-animal'])
  test(`Without JavaScript ${route} never sends form data`, () => noScript(async page => {
    const requests = [];
    page.on('request', r => requests.push(`${r.method()} ${r.url()}`));
    await page.goto(origin + route);
    const form = page.locator('[data-preview-form]');
    assert.equal(await form.getAttribute('method'), 'dialog');
    for (const input of await form.locator('input[type=email]').all()) await input.fill('synthetic@example.invalid');
    for (const input of await form.locator('input[type=password]').all()) await input.fill('synthetic-password');
    for (const c of await form.locator('input[required], textarea[required]').all()) {
      const type = await c.getAttribute('type');
      if (type === 'checkbox') await c.check();
      else if (type !== 'email' && type !== 'password') await c.fill(type === 'tel' ? '202-555-0100' : 'Synthetic');
    }
    for (const s of await form.locator('select[required]').all())
      await s.selectOption(await s.locator('option').evaluateAll(o => o.find(x => x.value && !x.disabled)?.value));
    const firstText = form.locator('input:not([type=checkbox]):not([type=radio]):not([type=hidden])').first();
    await firstText.focus();
    await page.keyboard.press('Enter'); // keyboard submission attempt
    await page.waitForTimeout(200);
    await form.locator('[type=submit]').focus();
    await page.keyboard.press('Enter');
    await form.locator('[type=submit]').click();
    await page.waitForTimeout(300);
    assert.equal(new URL(page.url()).search, '');
    assert.equal(page.url(), origin + route);
    // Fonts and assets are fine; nothing may be posted, and no typed value may appear in any URL.
    assert.deepEqual(requests.filter(u => !u.startsWith('GET ') || /synthetic|password/i.test(u)), []);
  }));

test('With JavaScript, answering "not currently safe" reveals the urgent guidance', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin + '/submit-animal');
    assert.equal(await visible(page, '[data-urgent-guidance]'), false);
    await page.locator('select[name="currently-safe"]').selectOption('no');
    assert.equal(await visible(page, '[data-urgent-guidance]'), true);
  } finally { await page.close(); }
});

// Founder-confirmed rule: paid tutors and independent commercial providers must be 18 or older.
// Foundation youth volunteering (ages 14-17) is in development and must not read as an active program.
test('age eligibility: paid providers are 18+, youth volunteering is not presented as active', async () => {
  for (const file of ['apply', 'customers', 'marketplace', 'services', 'partner', 'index', 'about', 'where-happys-fits'].map(n => n + '.html')) {
    const text = readFileSync(path.join(root, file), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, /age 14 and older|age 14\+|Age 14\+|14[–-]15|16[–-]17|Youth provider|youth provider|Youth Opportunities|eligible Houston youth|screened youth/, `${file} still advertises paid work to minors`);
  }
  const page = await browser.newPage();
  await page.goto(origin + '/apply');
  const copy = await page.locator('main').innerText();
  assert.match(copy, /must be at least 18 years old/);
  assert.match(copy, /ages 14 to 17[\s\S]{0,80}still in development[\s\S]{0,120}not an active program/i);
  const options = await page.locator('select[data-adult-only] option').allTextContents();
  assert.deepEqual(options, ['Choose one', 'Yes, I am 18 or older', 'No, I am under 18']);
  const fill = async age => {
    await page.reload();
    await page.fill('input[name=first-name]', 'T'); await page.fill('input[name=last-name]', 'T');
    await page.fill('input[name=email]', 't@example.com'); await page.fill('input[name=phone]', '5555555');
    await page.selectOption('select[data-adult-only]', age);
    await page.fill('textarea[name=availability]', 'x'); await page.fill('input[name=area]', 'x'); await page.fill('textarea[name=details]', 'x');
    await page.click('button[type=submit]');
    return page.locator('[data-preview-status]').innerText();
  };
  assert.match(await fill('no'), /at least 18 years old/);
  assert.equal(await page.locator('form.was-submitted').count(), 0);
  assert.match(await fill('yes'), /Preview only/);
  await page.close();
});

test('foster interest is adults only and no page shows the removed teen photograph', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origin + '/foster');
    assert.match(await page.locator('main').innerText(), /Foster applicants must be at least 18 years old/);
    const options = await page.locator('form select option').allTextContents();
    assert.ok(!options.includes('Under 18'));
    await page.fill('input[name=first-name]', 'T'); await page.fill('input[name=last-name]', 'T');
    await page.fill('input[name=email]', 't@example.com'); await page.fill('input[name=phone]', '5555555');
    await page.selectOption('select[data-adult-only]', 'no');
    await page.fill('input[name=area]', 'x');
    for (const sel of await page.locator('form select[required]:not([data-adult-only])').all()) {
      const values = await sel.locator('option').evaluateAll(o => o.map(x => x.value || x.textContent)); await sel.selectOption(values[1]);
    }
    for (const t of await page.locator('form textarea[required]').all()) await t.fill('x');
    await page.check('input[name=interest-consent]');
    await page.click('button[type=submit]');
    assert.match(await page.locator('[data-preview-status]').innerText(), /at least 18/);
  } finally { await page.close(); }
  for (const file of ['index.html', 'script.js', 'apply.html', 'services.html']) {
    assert.doesNotMatch(readFileSync(path.join(root, file), 'utf8'), /youth-tutoring/, file + ' still references the removed photo');
  }
});
