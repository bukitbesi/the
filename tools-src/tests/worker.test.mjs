// AI worker routes with a mocked Workers AI binding, edge cache and backup providers (fetch).
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.caches = { default: { match: async k => store.has(k.url) ? new Response(store.get(k.url)) : undefined, put: async (k, r) => { store.set(k.url, await r.text()); } } };
const { default: worker } = await import('../../tools-src/vision-worker/worker.js');
const calls = [], sent = [];
const QUOTA = '3036: You have used up your daily free allocation of 10,000 neurons';
const env = { AI: { run: async (model, input) => {
  calls.push(model);
  if (env.quota) throw new Error(QUOTA);
  if (model.includes('flux-2')) {
    if (env.kleinDown) throw new Error('model unavailable');
    const form = await new Response(input.multipart.body, { headers: { 'Content-Type': input.multipart.contentType } }).formData();
    sent.push(Object.fromEntries([...form.keys()].map(k => [k, form.get(k)])));
    return { image: 'S0xFSU4=' };
  }
  if (model.includes('flux')) return { image: 'QUJD' };
  if (model.includes('scout') || model.includes('vision')) return { response: '{"subject":"cat"}' };
  if (env.failFirst && model.includes('mistral')) throw new Error('model unavailable');
  return { response: 'Rewritten: ' + input.messages[1].content };
} } };
// Backup providers answer through fetch; each records the request and replies in the OpenAI format.
const remote = [];
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body), host = new URL(url).hostname;
  remote.push({ host, model: body.model, auth: init.headers.Authorization, reasoning: body.reasoning_effort });
  if (env.remoteDown && env.remoteDown.includes(host)) return new Response('{"error":"rate"}', { status: 429 });
  return new Response(JSON.stringify({ choices: [{ message: { content: `${host} says ${JSON.stringify(body.messages[1].content).slice(0, 40)}` } }] }), { status: 200 });
};
const ORIGIN = 'https://tool.thebukitbesi.com';
const post = (path, body, ip = '1.1.1.1', origin = ORIGIN) => worker.fetch(new Request('https://w.dev' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }), env).then(async r => ({ status: r.status, j: await r.json() }));
const withKeys = async (keys, fn) => { Object.assign(env, keys); try { await fn(); } finally { for (const k of Object.keys(keys)) delete env[k]; env.quota = false; env.remoteDown = null; remote.length = 0; } };

test('GET lists the routes and the backups that have a key; other origins are refused', async () => {
  const j = await (await worker.fetch(new Request('https://w.dev/'), env)).json();
  assert.deepEqual(j.routes, ['/', '/text', '/image', '/cartoon']); assert.deepEqual(j.backups, []);
  await withKeys({ GROQ_API_KEY: 'g', SEALION_API_KEY: 's' }, async () => {
    const k = await (await worker.fetch(new Request('https://w.dev/'), env)).json();
    assert.deepEqual(k.backups, ['groq', 'sealion']); assert.ok(!JSON.stringify(k).includes('"g"'));
  });
  assert.equal((await post('/text', { task: 'paraphrase', system: 's', user: 'u' }, '2.2.2.2', 'https://evil.example')).status, 403);
});

test('/text runs a task, validates it, falls back to the next model and reports quota', async () => {
  const ok = await post('/text', { task: 'paraphrase', system: 'Rewrite.', user: 'hello' }, '3.3.3.3');
  assert.equal(ok.status, 200); assert.equal(ok.j.text, 'Rewritten: hello'); assert.match(ok.j.model, /mistral/);
  assert.equal((await post('/text', { task: 'hack', system: 's', user: 'u' }, '3.3.3.4')).status, 400);
  assert.equal((await post('/text', { task: 'caption', system: 's', user: 'x'.repeat(1300) }, '3.3.3.5')).j.error, 'too_long');
  env.failFirst = true;
  const fb = await post('/text', { task: 'summarize', system: 's', user: 'text' }, '3.3.3.6');
  assert.match(fb.j.model, /llama-3.3/); env.failFirst = false;
  env.quota = true;
  assert.equal((await post('/text', { task: 'summarize', system: 's', user: 'text' }, '3.3.3.7')).j.error, 'quota'); env.quota = false;
});

test('/text sends Malay requests to the larger model first', async () => {
  calls.length = 0;
  const r = await post('/text', { task: 'grammar', lang: 'ms', system: 's', user: 'teks' }, '6.6.6.6');
  assert.equal(r.status, 200); assert.match(calls[0], /llama-3.3-70b/);
});

test('a spent Cloudflare allocation moves on to the backups in language order, skipping ones without a key', async () => {
  await withKeys({ GROQ_API_KEY: 'gk', GEMINI_API_KEY: 'mk', SEALION_API_KEY: 'sk', quota: true }, async () => {
    calls.length = 0;
    const en = await post('/text', { task: 'paraphrase', system: 's', user: 'hello' }, '7.7.7.1');
    assert.equal(en.status, 200); assert.match(en.j.model, /^groq:openai\/gpt-oss-120b$/); assert.match(en.j.text, /api\.groq\.com/);
    assert.equal(calls.length, 1, 'one quota error skips the other Cloudflare models');
    assert.equal(remote[0].auth, 'Bearer gk'); assert.equal(remote[0].reasoning, 'low');
    const ms = await post('/text', { task: 'paraphrase', lang: 'ms', system: 's', user: 'teks' }, '7.7.7.2');
    assert.match(ms.j.model, /^sealion:aisingapore\//);
    env.remoteDown = ['api.sea-lion.ai'];
    assert.match((await post('/text', { task: 'summarize', lang: 'ms', system: 's', user: 'teks' }, '7.7.7.3')).j.model, /^gemini:/);
    env.remoteDown = ['api.sea-lion.ai', 'generativelanguage.googleapis.com', 'api.groq.com'];
    assert.equal((await post('/text', { task: 'summarize', lang: 'ms', system: 's', user: 'teks' }, '7.7.7.4')).j.error, 'quota');
  });
});

test('MS_FIRST and *_MODEL variables change the order and the model without code', async () => {
  await withKeys({ SEALION_API_KEY: 'sk', MS_FIRST: 'sealion', SEALION_MODEL: 'aisingapore/other' }, async () => {
    calls.length = 0;
    const r = await post('/text', { task: 'paraphrase', lang: 'ms', system: 's', user: 'teks' }, '7.7.8.1');
    assert.equal(r.j.model, 'sealion:aisingapore/other'); assert.equal(calls.length, 0);
    assert.match((await post('/text', { task: 'paraphrase', system: 's', user: 'hello' }, '7.7.8.2')).j.model, /mistral/, 'English still starts on Cloudflare');
  });
});

test('the prompt writer is a creative task: blocked words are refused before any model', async () => {
  const ok = await post('/text', { task: 'prompt', system: 'Write a Midjourney prompt.', user: 'a cat in a batik shirt' }, '8.8.8.1');
  assert.equal(ok.status, 200);
  assert.equal((await post('/text', { task: 'prompt', system: 's', user: 'a naked person' }, '8.8.8.2')).j.error, 'blocked');
});

test('/image uses FLUX.2 klein with a size from quality, falls back to schnell, blocks unsafe prompts and limits each IP', async () => {
  assert.equal((await post('/image', { prompt: 'a nude person' }, '4.4.4.4')).j.error, 'blocked');
  assert.equal((await post('/image', { prompt: 'gambar bogel' }, '4.4.4.5')).j.error, 'blocked');
  sent.length = 0;
  const ok = await post('/image', { prompt: 'a cat eating durian in Penang, watercolour', quality: 'detail' }, '4.4.4.6');
  assert.equal(ok.j.image, 'S0xFSU4='); assert.match(ok.j.model, /flux-2-klein-4b/);
  assert.equal(sent[0].width, '1024'); assert.equal(sent[0].prompt, 'a cat eating durian in Penang, watercolour');
  await post('/image', { prompt: 'a red kite', steps: 4 }, '4.4.4.6');
  assert.equal(sent[1].width, '768', 'old pages that send steps still work');
  await post('/image', { prompt: 'a red kite' }, '4.4.4.6');
  assert.equal((await post('/image', { prompt: 'a red kite' }, '4.4.4.6')).j.error, 'rate');
  env.kleinDown = true;
  const fb = await post('/image', { prompt: 'a red kite' }, '4.4.4.7');
  assert.equal(fb.j.image, 'QUJD'); assert.match(fb.j.model, /schnell/); env.kleinDown = false;
  env.quota = true;
  assert.equal((await post('/image', { prompt: 'a red kite' }, '4.4.4.8')).j.error, 'quota'); env.quota = false;
});

test('/cartoon sends the photo to FLUX.2 klein with the style instruction and the photo shape', async () => {
  sent.length = 0;
  const r = await post('/cartoon', { image: 'data:image/jpeg;base64,QUJD', style: 'toon3d', w: 512, h: 384 }, '9.9.9.1');
  assert.equal(r.status, 200); assert.equal(r.j.image, 'S0xFSU4=');
  const f = sent[0];
  assert.match(f.prompt, /3D animated movie/); assert.match(f.prompt, /exact skin tone, ethnicity/);
  assert.equal(f.width, '768'); assert.equal(f.height, '576');
  assert.equal(f.input_image_0.type, 'image/jpeg'); assert.equal(await f.input_image_0.text(), 'ABC');
  assert.equal((await post('/cartoon', { image: 'data:image/jpeg;base64,QUJD', style: 'evil' }, '9.9.9.2')).status, 400);
  assert.equal((await post('/cartoon', { image: 'https://x.test/a.jpg', style: 'anime' }, '9.9.9.3')).j.error, 'bad_image');
  sent.length = 0;
  assert.equal((await post('/cartoon', { image: 'data:image/jpeg;base64,QUJD', style: 'anime' }, '9.9.9.4')).status, 200);
  assert.match(sent[0].prompt, /own eye colour/); assert.doesNotMatch(sent[0].prompt, /bright eyes/);
});

test('POST / describes pictures for Image to Prompt, with Gemini as the vision backup', async () => {
  const r = await post('/', { image: 'data:image/jpeg;base64,QUJD' }, '5.5.5.5');
  assert.equal(r.j.text, '{"subject":"cat"}'); assert.match(r.j.model, /scout/);
  await withKeys({ GEMINI_API_KEY: 'mk', quota: true }, async () => {
    const b = await post('/', { image: 'data:image/jpeg;base64,QUJD' }, '5.5.5.6');
    assert.equal(b.status, 200); assert.equal(b.j.model, 'gemini:gemini-flash-latest'); assert.equal(remote[0].host, 'generativelanguage.googleapis.com');
  });
});
