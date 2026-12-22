const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { before, after, test } = require('node:test');

const args = process.argv.slice(2);
const modulePath = args[0] && args[0] !== '--capture' ? args.shift() : null;
const { chromium } = require(modulePath ? path.resolve(modulePath) : 'playwright');
const origin = 'http://127.0.0.1:4173';
const widths = [1280, 768, 390];
const routes = [
  '/', '/about', '/account', '/animal-resources', '/animal-welfare', '/animals-in-need',
  '/apply', '/contact', '/create-account', '/customers', '/donate', '/foster',
  '/foster-network-how-it-works', '/global-picture', '/houston-specifically',
  '/how-it-works', '/i-found-a-cat', '/login', '/marketplace', '/mission', '/partner',
  '/privacy', '/report-concern', '/research', '/services', '/shop', '/submit-animal',
  '/volunteer-opportunities', '/photo-credits', '/welfare-operating-context', '/welfare-partnerships', '/welfare-practical-principle', '/what-actually-works', '/where-happys-fits',
];
const forms = [
  '/apply', '/contact', '/create-account', '/customers', '/foster',
  '/login', '/partner', '/submit-animal',
];
const allowedPath = pathname => routes.includes(pathname) ||
  ['/script.js', '/js-flag.js', '/styles.css', '/directory.css', '/resource-engine.js', '/resource-search.js', '/data/resource-directory.json', '/atmosphere.css', '/pages.css', '/favicon.svg'].includes(pathname) ||
  pathname.startsWith('/assets/');
const documents = new Map();
let browser;

before(async () => {
  const response = await fetch(origin, { redirect: 'error', signal: AbortSignal.timeout(3000) });
  assert.equal(response.status, 200, 'Start the local preview server on port 4173');
  browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
});
after(async () => browser?.close());

async function withPage(width, run, reducedMotion = 'reduce') {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    reducedMotion,
    serviceWorkers: 'block',
  });
  try {
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) {
        if (request.isNavigationRequest()) return route.abort();
        return route.fulfill({ status: 204 });
      }
      if (request.method() !== 'GET' || !allowedPath(url.pathname)) return route.abort();
      return route.continue();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    await run(page, context);
  } finally {
    await context.close();
  }
}

async function open(page, route) {
  const response = await page.goto(origin + route, { waitUntil: 'load', timeout: 12000 });
  assert.equal(response.status(), 200);
  if (route === '/account') {
    await page.waitForURL(origin + '/login', { waitUntil: 'load' });
    const alias = await fetch(origin + route, { redirect: 'error', signal: AbortSignal.timeout(3000) });
    return alias.text();
  }
  assert.equal(page.url(), origin + route, 'The clean URL should load directly');
}

async function layout(page) {
  return page.evaluate(async () => {
    const brokenImages = await Promise.all(Array.from(document.images, async img => {
      img.loading = 'eager';
      try {
        await img.decode();
        return img.naturalWidth > 0 ? null : img.currentSrc || img.src;
      } catch {
        return img.currentSrc || img.src;
      }
    }));
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      images: brokenImages.filter(Boolean),
      hasStyles: [...document.styleSheets].some(sheet => sheet.href?.startsWith(location.origin + '/styles.css')),
      hasMain: Boolean(document.querySelector('main')),
    };
  });
}

async function sweep(width, t) {
  await withPage(width, async page => {
    let errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    page.on('requestfailed', request => {
      errors.push(`${request.failure()?.errorText} ${request.url()}`);
    });
    for (const route of routes) {
      await t.test(route, async () => {
        errors = [];
        const redirectPage = await open(page, route);
        const result = await layout(page);
        if (width === widths[0]) {
          documents.set(route, await page.evaluate(html => {
            const source = html ? new DOMParser().parseFromString(html, 'text/html') : document;
            return {
              ids: Array.from(source.querySelectorAll('[id]'), el => el.id),
              links: Array.from(source.querySelectorAll('a[href], link[href], script[src]'), el =>
                new URL(el.getAttribute('href') ?? el.getAttribute('src'), location.href).href),
            };
          }, redirectPage));
        }
        assert.deepEqual({
          overflow: Math.max(0, result.overflow),
          images: result.images, hasStyles: result.hasStyles, hasMain: result.hasMain, errors,
        }, { overflow: 0, images: [], hasStyles: true, hasMain: true, errors: [] });
      });
    }
  }, 'no-preference');
}

async function checkLinks() {
  const failures = [];
  const checked = new Map();
  assert.equal(documents.size, routes.length, 'Collect links from every approved page');
  for (const [source, { links }] of documents) {
    for (const link of new Set(links)) {
      const url = new URL(link);
      if (['www.happysfoundation.org', 'happysfoundation.org'].includes(url.hostname)) {
        url.protocol = 'http:';
        url.host = new URL(origin).host;
      }
      if (url.origin !== origin) continue;
      const target = documents.get(url.pathname);
      if (!allowedPath(url.pathname) || (target && url.hash &&
          !target.ids.includes(decodeURIComponent(url.hash.slice(1))))) {
        failures.push(`${source} -> ${url.pathname}${url.hash} (unknown path or anchor)`);
        continue;
      }
      url.hash = '';
      if (!checked.has(url.href)) {
        const response = await fetch(url, { method: 'HEAD', redirect: 'manual' });
        checked.set(url.href, response.status);
      }
      if (checked.get(url.href) !== 200) {
        failures.push(`${source} -> ${url.pathname}${url.search} (HTTP ${checked.get(url.href)})`);
      }
    }
  }
  assert.deepEqual(failures, []);
}

async function navigation(page, width) {
  await open(page, '/');
  if (width === 390) {
    const menu = page.getByRole('button', { name: 'Open navigation', exact: true });
    await menu.press('Enter');
    const close = page.getByRole('button', { name: 'Close navigation', exact: true });
    assert.equal(await close.getAttribute('aria-expanded'), 'true');
    const resources = page.getByRole('button', { name: 'Expand Animal Resources' });
    await resources.press('Space');
    assert.equal(await page.getByRole('button', { name: 'Collapse Animal Resources' })
      .getAttribute('aria-expanded'), 'true');
    const menuPanel = page.locator('[data-mobile-menu]');
    await menuPanel.getByRole('link', { name: /Houston Animal Resources/ }).first().press('Enter');
    await page.waitForURL(origin + '/animal-resources');
    const reopen = page.getByRole('button', { name: 'Open navigation', exact: true });
    await reopen.press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await reopen.getAttribute('aria-expanded'), 'false');
    assert.equal(await reopen.evaluate(el => el === document.activeElement), true);
    return;
  }
  const menu = page.getByRole('button', { name: 'Open Our Mission menu', exact: true });
  await menu.press('ArrowDown');
  const close = page.getByRole('button', { name: 'Close Our Mission menu', exact: true });
  assert.equal(await close.getAttribute('aria-expanded'), 'true');
  const panel = page.locator('[data-nav-menu].is-open');
  assert.equal(await panel.locator('a:focus').count(), 1, 'ArrowDown focuses a menu link');
  await page.keyboard.press('Escape');
  assert.equal(await menu.getAttribute('aria-expanded'), 'false');
  assert.equal(await menu.evaluate(el => el.matches(':focus-visible')), true);
  await menu.press('Enter');
  await panel.getByRole('link', { name: /Our Mission/ }).first().press('Enter');
  await page.waitForURL(origin + '/mission');
}

async function guidance(page) {
  await open(page, '/i-found-a-cat');
  const slot = page.locator('[data-species-slot]');
  assert.equal(await slot.isVisible(), false);
  for (const [id, name] of [['cat', /cat/i], ['dog', /dog/i], ['wildlife', /wildlife/i]]) {
    const choice = page.getByRole('button', { name }).and(page.locator(`[data-species-target="${id}"]`));
    await choice.press('Enter');
    assert.equal(await choice.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await slot.locator('[data-species-guidance]:visible')
      .evaluateAll(items => items.map(el => el.dataset.speciesGuidance)), [id]);
  }
  await page.getByRole('button', { name: /wildlife/i }).press('Space');
  assert.equal(await slot.isVisible(), false);
  await page.locator('a[href="#emergency-guidance"]').press('Enter');
  await page.waitForURL(origin + '/i-found-a-cat#emergency-guidance');
  const emergency = page.locator('#emergency-guidance');
  assert.equal(await emergency.isVisible(), true);
  await emergency.getByRole('link', { name: /emergency/ }).press('Enter');
  await page.waitForURL(origin + '/animal-resources?service=emergency');
  assert.ok(await page.locator('[data-resource-entry]:visible').count() > 0);
  assert.equal(await page.locator('[data-resource-entry]:visible:not([data-services~="emergency"])').count(), 0);
}

async function previewForm(page, route) {
  await open(page, route);
  const form = page.locator('[data-preview-form]');
  const submit = form.getByRole('button', { name: /.+/ }).and(form.locator('[type=submit]'));
  const attempts = [];
  // An unexpected request is evidence of a regression. Intercept it before it leaves the browser.
  await page.route('**/*', async requestRoute => {
    const request = requestRoute.request();
    if (request.isNavigationRequest() || ['fetch', 'xhr', 'ping'].includes(request.resourceType()) ||
        request.method() !== 'GET') {
      attempts.push(`${request.method()} ${new URL(request.url()).pathname}`);
      return requestRoute.abort();
    }
    return requestRoute.fallback();
  });
  const submission = () => form.getAttribute('class');
  await submit.press('Enter');
  assert.doesNotMatch(await submission(), /\bwas-submitted\b/);
  assert.ok(await form.locator(':invalid').count() > 0, 'Empty required fields should be invalid');
  assert.equal(await form.locator(':invalid:focus').count(), 1, 'Focus should move to an invalid field');
  const email = form.locator('input[type=email]');
  await email.fill('not-an-email');
  assert.equal(await email.evaluate(el => el.validity.typeMismatch), true);
  await email.fill('synthetic@example.invalid');
  const required = await form.locator('input[required], textarea[required], select[required]').all();
  for (const control of required) {
    const tag = await control.evaluate(el => el.tagName);
    const type = await control.getAttribute('type');
    if (tag === 'SELECT') {
      const value = await control.locator('option').evaluateAll(options =>
        options.find(option => option.value && !option.disabled)?.value);
      assert.ok(value, 'A required select should offer a valid choice');
      await control.selectOption(value);
    } else if (type === 'checkbox') {
      await control.check();
    } else {
      await control.fill(type === 'email' ? 'synthetic@example.invalid' :
        type === 'tel' ? '202-555-0100' : 'Synthetic test data');
    }
  }
  if (route === '/create-account') {
    await submit.press('Enter');
    assert.match(await form.locator('[data-preview-status]').innerText(), /select at least one role/i);
    await form.getByRole('checkbox').first().check();
  }
  await submit.press('Enter');
  assert.match(await submission(), /\bwas-submitted\b/);
  assert.match(await form.locator('[data-preview-status]').innerText(), /preview|not connected|nothing was submitted/i);
  assert.deepEqual(attempts, []);
}

async function reducedMotion(page) {
  await open(page, '/');
  const state = await page.evaluate(() => ({
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    visible: [...document.querySelectorAll('.reveal')].every(el =>
      getComputedStyle(el).opacity === '1' && getComputedStyle(el).visibility === 'visible'),
    scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
  }));
  assert.deepEqual(state, { reduced: true, visible: true, scrollBehavior: 'auto' });
}

async function capture(route, label) {
  assert.ok(routes.includes(route), 'Capture requires an approved clean URL');
  assert.match(label, /^[a-zA-Z0-9-]+$/, 'Use letters, digits, or hyphens for the capture label');
  const directory = path.resolve('artifacts', 'public-site', label);
  await mkdir(path.dirname(directory), { recursive: true });
  await mkdir(directory);
  const manifest = { route, sections: {} };
  for (const width of widths) {
    await withPage(width, async page => {
      await open(page, route);
      assert.deepEqual((await layout(page)).images, []);
      const shot = async (name, screenshot, geometry) => {
        await writeFile(path.join(directory, name + '.png'), screenshot);
        manifest.sections[name] = {
          geometry,
          sha256: createHash('sha256').update(screenshot).digest('hex'),
        };
      };
      await shot(`${width}-page`, await page.screenshot({ fullPage: true, animations: 'disabled' }));
      const sections = await page.locator('header, main > section, footer').all();
      for (const [index, section] of sections.entries()) {
        if (!await section.isVisible()) continue;
        const name = await section.evaluate(el => el.id || el.tagName.toLowerCase());
        const geometry = await section.evaluate(el => {
          const bounds = el.getBoundingClientRect();
          return [bounds.x + scrollX, bounds.y + scrollY, bounds.width, bounds.height].map(Math.round);
        });
        await shot(`${width}-${index + 1}-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
          await section.screenshot({ animations: 'disabled' }), geometry);
      }
    });
  }
  await writeFile(path.join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Visual evidence: ${directory}`);
}

if (args[0] === '--capture') {
  test('Capture visual comparison evidence', () => capture(args[1], args[2]));
} else {
  for (const width of widths) {
    test(`Public routes at ${width}px`, t => sweep(width, t));
  }
  test('Internal links, fragments and linked runtime assets', checkLinks);
  test('Fundraising navigation, Stripe handoff, and direct email alternatives', async () => {
    const stripeUrl = 'https://donate.stripe.com/aFa00jb3F6Fi1YW3kE1ck00';
    const amounts = [
      ['$25', 'Donate $25', stripeUrl],
      ['$50', 'Donate $50', 'https://donate.stripe.com/dRmdR9dbNd3G6fc4oI1ck01'],
      ['$100', 'Donate $100', 'https://donate.stripe.com/3cIfZh3Bd1kYeLI6wQ1ck02'],
      ['$250', 'Donate $250', 'https://donate.stripe.com/cNibJ1gnZbZCavsf3m1ck03'],
      ['Other amount', 'Donate Now', stripeUrl],
    ];
    for (const width of widths) {
      await withPage(width, async (page, context) => {
        await open(page, '/');
        const hero = page.locator('[data-home-hero]');
        const support = hero.getByRole('link', { name: 'Support Our Mission' });
        const how = hero.getByRole('link', { name: 'See How It Works' });
        await how.click();
        await page.waitForURL(origin + '/how-it-works');
        await open(page, '/');
        await support.focus();
        assert.ok(await support.evaluate(link => link.matches(':focus-visible')));
        await support.press('Enter');
        await page.waitForURL(origin + '/donate');
        assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), "Help us build Happy's Foundation.");
        assert.ok(await page.getByText('Our initial fundraising goal: $2,000', { exact: true }).isVisible());
        const picker = page.getByRole('group', { name: 'Suggested gifts' });
        const donate = page.locator('#donation-action');
        const details = page.locator('#donation-status');
        assert.equal(await donate.getAttribute('target'), '_blank');
        assert.deepEqual((await donate.getAttribute('rel')).split(/\s+/).sort(), ['noopener', 'noreferrer']);
        assert.match(await details.innerText(), /choose your contribution amount.*Stripe securely processes/i);
        assert.equal(await details.getByRole('link').getAttribute('href'), 'mailto:info@happysfoundation.org');
        // Intercept the outbound navigation locally so Stripe receives no request.
        for (const url of new Set(amounts.map(([, , url]) => url))) {
          await context.route(url, route => route.fulfill({
            contentType: 'text/plain',
            body: 'Stripe navigation intercepted by the local test.',
          }));
        }
        const defaultAmount = picker.getByRole('radio', { name: '$25', exact: true });
        assert.ok(await defaultAmount.isChecked());
        assert.equal(await donate.innerText(), 'Donate $25');
        assert.equal(await donate.getAttribute('href'), stripeUrl);
        await defaultAmount.focus();
        await page.keyboard.press('ArrowRight');
        const nextAmount = picker.getByRole('radio', { name: '$50', exact: true });
        assert.ok(await nextAmount.isChecked());
        assert.equal(await donate.innerText(), 'Donate $50');
        assert.ok(await nextAmount.evaluate(input =>
          input.matches(':focus-visible') && getComputedStyle(input.nextElementSibling).outlineStyle === 'solid'));

        for (const [name, label, url] of amounts) {
          const option = picker.getByRole('radio', { name, exact: true });
          await picker.getByText(name, { exact: true }).click();
          assert.ok(await option.isChecked(), name);
          assert.equal(await picker.getByRole('radio', { checked: true }).count(), 1);
          assert.ok(await page.getByRole('link', { name: label, exact: true }).isVisible());
          assert.equal(await donate.getAttribute('href'), url);
          const [checkout, popup] = await Promise.all([
            context.waitForEvent('request', request => request.url() === url),
            context.waitForEvent('page'),
            donate.click(),
          ]);
          assert.equal(checkout.method(), 'GET');
          assert.ok(checkout.isNavigationRequest());
          await popup.waitForURL(url);
          assert.equal(await popup.evaluate(() => window.opener === null), true);
          assert.equal(page.url(), origin + '/donate');
          await popup.close();
        }
        const waysToHelp = page.locator('.donate-campaign-copy').filter({
          has: page.getByRole('heading', { name: 'Other ways to help' }),
        });
        assert.equal(await waysToHelp.getByRole('listitem').count(), 4);
        assert.match(await waysToHelp.getByRole('link', { name: 'Email Us' }).getAttribute('href'),
          /^mailto:info@happysfoundation\.org\?/);
        await waysToHelp.getByRole('link', { name: 'Get Involved' }).click();
        await page.waitForURL(origin + '/services');
        await open(page, '/');
        await page.getByRole('link', { name: 'Support the Foundation', exact: true }).click();
        await page.waitForURL(origin + '/donate');
        await open(page, '/');
        const menu = page.getByRole('button', { name: 'Open navigation', exact: true });
        if (await menu.isVisible()) await menu.click();
        await page.getByRole('link', { name: 'Donate', exact: true }).filter({ visible: true }).first().click();
        await page.waitForURL(origin + '/donate');
        for (const route of ['/partner', '/contact']) {
          await open(page, route);
          const email = page.locator('.page-hero a[href^="mailto:info@happysfoundation.org"]');
          assert.ok(await email.isVisible());
          assert.match(await page.locator('.form-disclosure').innerText(), /preview only/i);
        }
      });
    }
  });
  for (const width of widths) {
    test(`Keyboard navigation at ${width}px`, () => withPage(width, page => navigation(page, width)));
  }
  test('Mobile Escape returns focus from a submenu to its menu toggle', () =>
    withPage(390, async page => {
      await open(page, '/');
      const menu = page.getByRole('button', { name: 'Open navigation', exact: true });
      await menu.press('Enter');
      await page.getByRole('button', { name: 'Expand Animal Resources' }).press('Enter');
      await page.locator('[data-mobile-menu]').getByRole('link', { name: 'Houston Animal Resources' })
        .focus();
      await page.keyboard.press('Escape');
      assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      assert.equal(await menu.evaluate(el => el === document.activeElement), true,
        'Keyboard focus should return to the visible menu toggle');
    }));
  test('Species selection and emergency directory path', () => withPage(390, guidance));
  for (const route of forms) {
    test(`Local preview validation on ${route}`, () => withPage(390, page => previewForm(page, route)));
  }
  test('Reduced-motion access to content', () => withPage(390, reducedMotion));
  test('Reflow at 320 CSS pixels, equivalent to 400% zoom from 1280px', () =>
    withPage(320, async page => {
      for (const route of ['/', '/i-found-a-cat', '/contact', '/donate', '/partner', '/about']) {
        await open(page, route);
        assert.ok((await layout(page)).overflow <= 0, `${route} overflows at 320px`);
      }
    }));
}
