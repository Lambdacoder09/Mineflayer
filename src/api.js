const http = require('node:http')
const { dashboardApiPort, updateRuntimeConfig, workers } = require('./config')
const { getDashboardState, updateBotState } = require('./state')
const { waitForToolFromPlayer } = require('./service')

function startApiServer() {
  const server = http.createServer(async (req, res) => {
    try {
      setCorsHeaders(res)

      if (req.method === 'OPTIONS') {
        res.writeHead(204)
        res.end()
        return
      }

      const url = new URL(req.url, `http://${req.headers.host}`)

      if (req.method === 'GET' && url.pathname === '/api/status') {
        return sendJson(res, 200, getDashboardState())
      }

      if (req.method === 'PUT' && url.pathname === '/api/config') {
        const body = await readJsonBody(req)
        const config = updateRuntimeConfig(body)
        return sendJson(res, 200, { ok: true, config })
      }

      const workerMatch = url.pathname.match(/^\/api\/workers\/([^/]+)\/command$/)
      if (req.method === 'POST' && workerMatch) {
        const username = decodeURIComponent(workerMatch[1])
        const worker = workers.find(entry => entry.username === username)

        if (!worker) {
          return sendJson(res, 404, { ok: false, error: 'Worker not found' })
        }

        const body = await readJsonBody(req)
        await applyWorkerCommand(worker, body.command)
        return sendJson(res, 200, { ok: true, state: getDashboardState() })
      }

      return sendJson(res, 404, { ok: false, error: 'Not found' })
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message })
    }
  })

  server.listen(dashboardApiPort, () => {
    console.log(`[api] dashboard api listening on http://localhost:${dashboardApiPort}`)
  })
}

async function applyWorkerCommand(worker, command) {
  if (command === 'pause') {
    worker.pausedForTools = true
    updateBotState(worker.username, { paused: true, action: 'paused from dashboard' })
    return
  }

  if (command === 'resume') {
    worker.pausedForTools = false
    worker.waitingForTool = false
    updateBotState(worker.username, { paused: false, waitingForTool: false, action: 'resumed from dashboard' })
    return
  }

  if (command === 'tools') {
    worker.pausedForTools = true
    updateBotState(worker.username, { paused: true, waitingForTool: true, action: 'fetching tools from chest area' })
    await waitForToolFromPlayer(worker)
    return
  }

  throw new Error(`Unsupported command: ${command}`)
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req) {
  const chunks = []

  for await (const chunk of req) {
    chunks.push(chunk)
  }

  if (chunks.length === 0) return {}

  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

module.exports = {
  startApiServer
}
