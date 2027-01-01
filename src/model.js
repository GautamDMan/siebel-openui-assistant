const { execFile } = require('child_process');

const run = args => new Promise(res =>
  execFile('foundry', args, { timeout: 15000 }, (e, out, err) => res(`${out}${err}`)));

async function endpoint(configured) {
  if (configured) return configured.replace(/\/(v1\/?)?$/, '');
  // newer CLI uses "server", older uses "service"
  for (const noun of ['server', 'service']) {
    const m = (await run([noun, 'status'])).match(/https?:\/\/(?:127\.0\.0\.1|localhost):\d+/i);
    if (m) return m[0];
  }
  throw new Error('Foundry Local not found. Start it, or set siebel.endpoint.');
}

async function listModels(base) {
  const r = await fetch(`${base}/v1/models`);
  if (!r.ok) throw new Error(`Model list failed: ${r.status}`);
  return (await r.json()).data.map(m => m.id);
}

async function chat(base, model, messages, onText, signal) {
  const r = await fetch(`${base}/v1/chat/completions`, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true, temperature: 0.2, max_tokens: 2000 })
  });
  if (!r.ok) throw new Error(`Model error ${r.status}: ${await r.text()}`);
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of r.body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
      const text = JSON.parse(line.slice(5)).choices?.[0]?.delta?.content;
      if (text) onText(text);
    }
  }
}

module.exports = { endpoint, listModels, chat };
