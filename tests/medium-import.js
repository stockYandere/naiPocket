'use strict';
// Images made on V5 Full Medium are recognised by the weights hash in "Source",
// shown as Medium in the import preview, and applied without touching the
// user's High steps and sampler.
const path = require('path'), assert = require('assert');
const { chromium } = require('playwright');
const assets = path.resolve(__dirname, '../app/src/main/assets');
const executable = process.env.NAI_CHROMIUM_PATH;
function chunk(type, text) { const body = Buffer.from(text, 'latin1'), n = Buffer.alloc(4); n.writeUInt32BE(body.length); return Buffer.concat([n, Buffer.from(type), body, Buffer.alloc(4)]); }
const base = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVb4AAAAASUVORK5CYII=', 'base64');
function png(source, comment) {
  return Buffer.concat([base.subarray(0, base.length - 12), chunk('tEXt', 'Software\0NovelAI'), chunk('tEXt', 'Source\0' + source),
    chunk('tEXt', 'Comment\0' + JSON.stringify(comment)), base.subarray(base.length - 12)]).toString('base64');
}
const comment = { prompt: 'medium girl', uc: 'nsfw, lowres', steps: 14, sampler: 'k_euler_ancestral', scale: 6, width: 832, height: 1216, seed: 5,
  v4_prompt: { caption: { base_caption: 'medium girl', char_captions: [] } }, v4_negative_prompt: { caption: { base_caption: 'nsfw, lowres', char_captions: [] } } };
(async () => {
  const browser = await chromium.launch({ headless: true, ...(executable ? { executablePath: executable } : {}), args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 412, height: 915 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { window._d = ''; window.AndroidNovelAI = { loadDraft: () => window._d, saveDraft: v => (window._d = v, true), loadRandomPreferences: () => '', saveRandomPreferences: () => true, loadSeedPreferences: () => '', saveSeedPreferences: () => true, loadFrequentWords: () => '', saveFrequentWords: () => true, loadRandomAsset: () => '', hasToken: () => false, isBackgroundExecutionAllowed: () => true, shouldShowBackgroundSetup: () => false, listArchivedImages: () => '{}' }; });
    await page.goto('file://' + path.join(assets, 'v01139.html'));
    const read = (b64) => page.evaluate(async b64 => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const meta = await readImageMetadata(new File([bytes], 'x.png', { type: 'image/png' }));
      return { model: meta.model, effort: meta.effort, steps: meta.steps, label: modelLabel(meta.model, meta.effort), meta };
    }, b64);

    const medium = await read(png('NovelAI Diffusion V5 93F4BD30', comment));
    assert.deepStrictEqual([medium.model, medium.effort, medium.label], ['NovelAI V5 Full', 'medium', 'NovelAI V5 Full · Medium']);
    assert.strictEqual((await read(png('NovelAI Diffusion V5 70AB5786', comment))).effort, 'medium');
    const high = await read(png('NovelAI Diffusion V5 657484A5', Object.assign({}, comment, { steps: 28, sampler: 'k_dpmpp_2m_sde' })));
    assert.deepStrictEqual([high.model, high.effort], ['NovelAI V5 Full', 'high']);
    const curated = await read(png('NovelAI Diffusion V5 DB276663', comment));
    assert.deepStrictEqual([curated.model, curated.effort], ['NovelAI V5 Curated', ''], 'Curated is no longer read as Full');

    // Apply a Medium image: effort follows, the High steps/sampler stay.
    await page.evaluate(meta => { state.steps = 28; state.sampler = 'k_dpmpp_2m_sde'; state.effort = 'high'; state.pendingImport = meta;
      ['#importMainPositive', '#importMainNegative', '#importCharacters', '#importSettings'].forEach(id => { const el = document.querySelector(id); if (el) { el.disabled = false; el.checked = id === '#importSettings'; } });
      document.querySelector('#applyImport').click(); }, medium.meta);
    let s = await page.evaluate(() => ({ effort: state.effort, steps: state.steps, sampler: state.sampler, scale: state.scale, wire: modelWireId(state.model) }));
    assert.deepStrictEqual(s, { effort: 'medium', steps: 28, sampler: 'k_dpmpp_2m_sde', scale: 6, wire: 'nai-diffusion-5-full-medium' });

    // A High image switches back and brings its steps and sampler.
    await page.evaluate(meta => { state.pendingImport = meta; document.querySelector('#importSettings').checked = true; document.querySelector('#applyImport').click(); }, high.meta);
    s = await page.evaluate(() => ({ effort: state.effort, steps: state.steps, sampler: state.sampler }));
    assert.deepStrictEqual(s, { effort: 'high', steps: 28, sampler: 'k_dpmpp_2m_sde' });

    // History reuse reads the effort from the model id that was sent.
    assert.deepStrictEqual(await page.evaluate(() => [effortFromWireId('nai-diffusion-5-full-medium'), effortFromWireId('nai-diffusion-5-full'), effortFromWireId('nai-diffusion-5-curated')]), ['medium', 'high', '']);
    assert.deepStrictEqual(errors, []);
    console.log('Medium import tests passed: Source hashes for Medium/High/Curated, preview label, import apply, history effort.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
