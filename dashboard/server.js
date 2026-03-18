const API_TARGET = 'http://localhost:3001'

const server = Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url)

    if (url.pathname.startsWith('/api/')) {
      const upstream = await fetch(`${API_TARGET}${url.pathname}${url.search}`, {
        method: req.method,
        headers: req.headers,
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : await req.text()
      })

      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          'content-type': upstream.headers.get('content-type') || 'application/json'
        }
      })
    }

    const filePath = url.pathname === '/' ? 'dashboard/public/index.html' : `dashboard/public${url.pathname}`
    const file = Bun.file(filePath)

    if (await file.exists()) {
      return new Response(file)
    }

    return new Response('Not found', { status: 404 })
  }
})

console.log(`Dashboard running on http://localhost:${server.port}`)
