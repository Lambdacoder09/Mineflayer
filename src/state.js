const { getRuntimeConfig, workers } = require('./config')

const botState = new Map()

for (const worker of workers) {
  botState.set(worker.username, {
    username: worker.username,
    role: worker.role,
    connection: 'idle',
    action: 'waiting to start',
    paused: false,
    waitingForTool: false,
    inventoryCount: 0,
    lastError: '',
    lastUpdate: new Date().toISOString()
  })
}

function updateBotState(username, patch) {
  const current = botState.get(username) || {
    username,
    connection: 'unknown',
    action: 'unknown',
    paused: false,
    waitingForTool: false,
    inventoryCount: 0,
    lastError: '',
    lastUpdate: new Date().toISOString()
  }

  const next = {
    ...current,
    ...patch,
    lastUpdate: new Date().toISOString()
  }

  botState.set(username, next)
  return next
}

function getDashboardState() {
  return {
    config: getRuntimeConfig(),
    bots: Array.from(botState.values()).sort((a, b) => a.username.localeCompare(b.username))
  }
}

module.exports = {
  updateBotState,
  getDashboardState
}
