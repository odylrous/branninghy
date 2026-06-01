import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { html } from 'hono/html'

// ── Types ──────────────────────────────────────────────────
interface UrlEntry {
  originalUrl: string
  code: string
  clicks: number
  createdAt: string
}

// ── In-memory store ────────────────────────────────────────
const urls = new Map<string, UrlEntry>()

// ── Helpers ────────────────────────────────────────────────
function generateCode(length = 6): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

function isValidUrl(str: string): boolean {
  try {
    const u = new URL(str)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

// ── App ────────────────────────────────────────────────────
const app = new Hono()

app.use('*', logger())
app.use('/api/*', cors())

// ── API routes ─────────────────────────────────────────────

// Create short URL
app.post('/api/shorten', async (c) => {
  const body = await c.req.json<{ url?: string }>()

  if (!body.url || !isValidUrl(body.url)) {
    return c.json({ error: 'A valid HTTP/HTTPS URL is required' }, 400)
  }

  // Return existing entry if URL was already shortened
  for (const entry of urls.values()) {
    if (entry.originalUrl === body.url) {
      return c.json(entry, 200)
    }
  }

  let code = generateCode()
  while (urls.has(code)) {
    code = generateCode()
  }

  const entry: UrlEntry = {
    originalUrl: body.url,
    code,
    clicks: 0,
    createdAt: new Date().toISOString(),
  }
  urls.set(code, entry)

  return c.json(entry, 201)
})

// List all URLs
app.get('/api/urls', (c) => {
  const entries = Array.from(urls.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
  return c.json(entries)
})

// Get stats for a single URL
app.get('/api/urls/:code', (c) => {
  const entry = urls.get(c.req.param('code'))
  if (!entry) {
    return c.json({ error: 'Not found' }, 404)
  }
  return c.json(entry)
})

// Delete a short URL
app.delete('/api/urls/:code', (c) => {
  const code = c.req.param('code')
  if (!urls.delete(code)) {
    return c.json({ error: 'Not found' }, 404)
  }
  return c.json({ ok: true })
})

// ── Frontend ───────────────────────────────────────────────

const frontendHtml = html`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hono URL Shortener</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #0f172a; color: #e2e8f0;
      min-height: 100vh; display: flex; flex-direction: column; align-items: center;
      padding: 2rem 1rem;
    }
    h1 { font-size: 2rem; margin-bottom: .25rem; }
    .subtitle { color: #94a3b8; margin-bottom: 2rem; }
    .card {
      background: #1e293b; border-radius: 12px; padding: 1.5rem;
      width: 100%; max-width: 600px; margin-bottom: 1.5rem;
      box-shadow: 0 4px 24px rgba(0,0,0,.3);
    }
    form { display: flex; gap: .5rem; }
    input[type="url"] {
      flex: 1; padding: .65rem .9rem; border-radius: 8px;
      border: 1px solid #334155; background: #0f172a; color: #e2e8f0;
      font-size: .95rem; outline: none; transition: border-color .2s;
    }
    input[type="url"]:focus { border-color: #f97316; }
    button {
      padding: .65rem 1.2rem; border: none; border-radius: 8px;
      background: #f97316; color: #fff; font-weight: 600; cursor: pointer;
      font-size: .95rem; transition: background .2s;
    }
    button:hover { background: #ea580c; }
    .result {
      margin-top: 1rem; padding: .75rem; border-radius: 8px;
      background: #0f172a; display: none; word-break: break-all;
    }
    .result a { color: #38bdf8; text-decoration: none; }
    .result a:hover { text-decoration: underline; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; color: #94a3b8; font-size: .8rem; text-transform: uppercase;
         padding: .5rem; border-bottom: 1px solid #334155; }
    td { padding: .6rem .5rem; border-bottom: 1px solid #1e293b; font-size: .9rem; }
    td a { color: #38bdf8; text-decoration: none; }
    td a:hover { text-decoration: underline; }
    .clicks { text-align: center; font-weight: 600; color: #f97316; }
    .empty { color: #64748b; text-align: center; padding: 2rem; }
    .original-url { max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .delete-btn {
      background: transparent; color: #ef4444; border: 1px solid #ef4444;
      padding: .25rem .6rem; border-radius: 6px; font-size: .8rem; cursor: pointer;
    }
    .delete-btn:hover { background: #ef4444; color: #fff; }
  </style>
</head>
<body>
  <h1>Hono URL Shortener</h1>
  <p class="subtitle">Fast, simple link shortening powered by Hono</p>

  <div class="card">
    <form id="shorten-form">
      <input type="url" id="url-input" placeholder="https://example.com/very/long/url" required />
      <button type="submit">Shorten</button>
    </form>
    <div class="result" id="result">
      Short URL: <a id="short-link" href="#" target="_blank"></a>
    </div>
  </div>

  <div class="card">
    <h2 style="margin-bottom: 1rem; font-size: 1.2rem;">Shortened URLs</h2>
    <div id="url-list"></div>
  </div>

  <script>
    const BASE = window.location.origin;
    const form = document.getElementById('shorten-form');
    const urlInput = document.getElementById('url-input');
    const resultDiv = document.getElementById('result');
    const shortLink = document.getElementById('short-link');
    const urlList = document.getElementById('url-list');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = urlInput.value.trim();
      if (!url) return;
      try {
        const res = await fetch(BASE + '/api/shorten', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        const data = await res.json();
        if (data.error) { alert(data.error); return; }
        const short = BASE + '/' + data.code;
        shortLink.href = short;
        shortLink.textContent = short;
        resultDiv.style.display = 'block';
        urlInput.value = '';
        loadUrls();
      } catch (err) { alert('Failed to shorten URL'); }
    });

    async function loadUrls() {
      try {
        const res = await fetch(BASE + '/api/urls');
        const data = await res.json();
        if (!data.length) {
          urlList.innerHTML = '<p class="empty">No URLs shortened yet.</p>';
          return;
        }
        let rows = data.map(function(u) {
          return '<tr>' +
            '<td><a href="' + BASE + '/' + u.code + '" target="_blank">' + u.code + '</a></td>' +
            '<td class="original-url" title="' + u.originalUrl + '">' + u.originalUrl + '</td>' +
            '<td class="clicks">' + u.clicks + '</td>' +
            '<td><button class="delete-btn" onclick="deleteUrl(\'' + u.code + '\')">Delete</button></td>' +
          '</tr>';
        }).join('');
        urlList.innerHTML =
          '<table><thead><tr><th>Short</th><th>Original</th><th>Clicks</th><th></th></tr></thead>' +
          '<tbody>' + rows + '</tbody></table>';
      } catch (e) { urlList.innerHTML = '<p class="empty">Failed to load URLs.</p>'; }
    }

    async function deleteUrl(code) {
      if (!confirm('Delete this short URL?')) return;
      await fetch(BASE + '/api/urls/' + code, { method: 'DELETE' });
      loadUrls();
    }

    loadUrls();
    setInterval(loadUrls, 5000);
  </script>
</body>
</html>`

// Serve frontend
app.get('/', (c) => c.html(frontendHtml))

// ── Redirect (must be last) ────────────────────────────────
app.get('/:code', (c) => {
  const entry = urls.get(c.req.param('code'))
  if (!entry) {
    return c.json({ error: 'Short URL not found' }, 404)
  }
  entry.clicks++
  return c.redirect(entry.originalUrl, 302)
})

// ── Start server ───────────────────────────────────────────
const port = 3000
console.log(`Hono URL Shortener running on http://localhost:${port}`)
serve({ fetch: app.fetch, port })
