# Hono URL Shortener

A simple URL shortener API with a web frontend, built with [Hono](https://hono.dev).

## Features

- **Create** short URLs via `POST /api/shorten`
- **Redirect** via `GET /:code` (increments click count)
- **List** all URLs with click counts via `GET /api/urls`
- **Stats** for a single URL via `GET /api/urls/:code`
- **Delete** a short URL via `DELETE /api/urls/:code`
- **Web UI** at `/` for creating and managing short links

## Quick Start

```bash
# Install dependencies
npm install

# Start the dev server (auto-reload)
npm run dev

# Or start without watch
npm start
```

Open <http://localhost:3000> in your browser.

## API Reference

### `POST /api/shorten`

Create a short URL.

```json
// Request body
{ "url": "https://example.com/some/long/path" }

// Response 201
{
  "originalUrl": "https://example.com/some/long/path",
  "code": "aB3xYz",
  "clicks": 0,
  "createdAt": "..."
}
```

### `GET /api/urls`

List all shortened URLs, sorted by creation date (newest first).

### `GET /api/urls/:code`

Get stats (click count, original URL) for a specific short code.

### `DELETE /api/urls/:code`

Delete a shortened URL.

### `GET /:code`

Redirects to the original URL and increments the click counter.
