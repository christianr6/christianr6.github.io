// Act on a running dashboard the way a user does. verify.py calls this; steps are in SKILL.md.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { VERIFY_URL: url, VERIFY_EVIDENCE: out, VERIFY_RUN_DIR: run, VERIFY_FIXTURES: fixtures } = process.env;

(async () => {
  const steps = process.argv.slice(2);
  const browser = await chromium.launch(process.env.VERIFY_CHROMIUM ? { executablePath: process.env.VERIFY_CHROMIUM } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true });
  page.setDefaultTimeout(15000);
  const log = [], requestsBefore = fs.readFileSync(path.join(run, 'requests.log'), 'utf8').length;
  const note = line => { log.push(line); console.log(line); };
  const visible = locator => locator.filter({ visible: true }).first();
  const widget = (kind, label) => visible(page.getByTestId(kind).filter({ hasText: label }));
  const cells = text => page.getByRole('gridcell', { includeHidden: true }).filter({ hasText: text });   // tables are drawn on a canvas; the cells sit hidden beside it
  let shots = 0;

  // Streamlit reruns the whole script after each action, so wait for the rerun to start and finish.
  const settle = async () => {
    await page.waitForTimeout(400);
    await page.waitForFunction(() => document.querySelector('[data-testid="stApp"]')?.dataset.testScriptState === 'notRunning', null, { timeout: 90000 });
    await page.waitForTimeout(200);
  };
  // Streamlit scrolls inside the page, so a full-page shot stops at the window's edge. Grow the window to fit first.
  const fit = async () => {
    const needed = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('[data-testid="stMain"], [data-testid="stSidebarContent"]')].map(e => e.scrollHeight)));
    if (needed <= page.viewportSize().height) return;
    await page.setViewportSize({ width: 1280, height: Math.min(needed, 8000) });
    await page.waitForTimeout(500);
  };
  const shoot = async name => { await fit(); return page.screenshot({ path: path.join(out, `${String(++shots).padStart(2, '0')}-${name.replace(/[^\w-]+/g, '_')}.png`), fullPage: true }); };
  const pair = text => { const at = text.indexOf('='); if (at < 0) throw new Error(`expected LABEL=VALUE, got ${text}`); return [text.slice(0, at), text.slice(at + 1)]; };

  const act = {
    tab: name => page.getByRole('tab', { name }).click(),
    click: name => visible(page.getByRole('button', { name })).click(),
    open: name => visible(page.getByTestId('stExpander').filter({ hasText: name })).locator('summary').click(),
    fill: async text => { const [label, value] = pair(text); const box = visible(page.locator('input, textarea').and(page.getByLabel(label))); await box.fill(value); await box.press('Enter'); },
    check: label => widget('stCheckbox', label).locator('label').click(),
    radio: label => visible(page.getByTestId('stRadio').locator('label').filter({ hasText: label })).click(),
    pick: async text => { await visible(page.getByRole('combobox')).click(); await visible(page.getByRole('option').filter({ hasText: text })).click(); },
    slide: async text => {
      const [label, value] = pair(text), thumb = widget('stSlider', label).getByRole('slider');
      const now = Number(await thumb.inputValue()), key = now < Number(value) ? 'ArrowRight' : 'ArrowLeft';
      for (let left = Math.abs(Number(value) - now); left > 0; left--) await thumb.press(key);
      if (await thumb.inputValue() !== value) throw new Error(`${label} stopped at ${await thumb.inputValue()}`);
    },
    row: number => visible(page.getByTestId('stDataFrame')).locator('canvas').first().click({ position: { x: 16, y: 35 * Number(number) + 17 }, force: true }),
    upload: async text => { const [label, file] = pair(text); await page.getByTestId('stFileUploader').filter({ hasText: label }).locator('input[type=file]').setInputFiles(path.resolve(fixtures, file)); },
    download: async name => {
      const [file] = await Promise.all([page.waitForEvent('download'), visible(page.getByRole('button', { name })).click()]);
      await file.saveAs(path.join(out, file.suggestedFilename()));
    },
    reload: async () => { await page.reload(); await page.getByRole('heading', { level: 1 }).waitFor(); },
    mode: async name => fs.writeFileSync(path.join(run, 'mode'), name),
  };
  const look = {
    see: text => visible(page.getByText(text)).waitFor({ timeout: 20000 }),
    gone: async text => { if (await page.getByText(text).filter({ visible: true }).count()) throw new Error(`still on the page: ${text}`); },
    cell: async text => cells(text).first().waitFor({ state: 'attached', timeout: 10000 }),
    nocell: async text => { if (await cells(text).count()) throw new Error(`still in a table: ${text}`); },
    choice: async text => { const now = await visible(page.getByRole('combobox')).inputValue(); if (!now.includes(text)) throw new Error(`the menu shows ${now}`); },
    metric: async text => {
      const [label, wanted] = pair(text), shown = (await widget('stMetric', label).getByTestId('stMetricValue').innerText()).trim();
      if (shown !== wanted) throw new Error(`${label} shows ${shown}, expected ${wanted}`);
    },
    requests: async wanted => {
      const sent = fs.readFileSync(path.join(run, 'requests.log'), 'utf8').slice(requestsBefore).split('\n').filter(Boolean).length;
      if (sent !== Number(wanted)) throw new Error(`${sent} outside requests, expected ${wanted}`);
    },
    file: async text => { const [name, wanted] = pair(text); if (!fs.readFileSync(path.join(out, name), 'utf8').includes(wanted)) throw new Error(`${name} does not contain ${wanted}`); },
    shot: shoot,
  };

  let failed = false;
  try {
    if (steps[0]?.startsWith('mode:')) await act.mode(steps[0].slice(5));    // so the first load sees it too
    await page.goto(url);
    await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 60000 });
    await settle();
    await shoot('start');
    for (const step of steps) {
      const at = step.indexOf(':'), verb = at < 0 ? step : step.slice(0, at), rest = at < 0 ? '' : step.slice(at + 1);
      if (!act[verb] && !look[verb]) throw new Error(`unknown step: ${step}`);
      await (act[verb] || look[verb])(rest);
      if (act[verb]) await settle();
      const crash = page.getByTestId('stException');
      if (await crash.count()) throw new Error(`the dashboard crashed: ${(await crash.first().innerText()).slice(0, 600)}`);
      if (act[verb] && verb !== 'mode') await shoot(verb + '-' + rest.slice(0, 40));
      note(`ok   ${step}`);
    }
  } catch (problem) {
    failed = true;
    note(`FAIL ${steps[log.length] ?? '(opening the page)'}\n     ${problem.message.split('\n').slice(0, 8).join('\n     ')}`);
  }
  await shoot(failed ? 'failed' : 'end').catch(() => {});
  fs.writeFileSync(path.join(out, 'page.aria.txt'), await page.locator('body').ariaSnapshot().catch(() => ''));
  fs.writeFileSync(path.join(out, 'requests.log'), fs.readFileSync(path.join(run, 'requests.log'), 'utf8').slice(requestsBefore));
  fs.writeFileSync(path.join(out, 'steps.log'), log.join('\n') + '\n');
  fs.writeFileSync(path.join(run, 'mode'), 'ok');
  await browser.close();
  console.log(`${failed ? 'FAILED' : 'passed'}  evidence: ${out}`);
  process.exit(failed ? 1 : 0);
})();
