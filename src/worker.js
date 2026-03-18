const mineflayer = require('mineflayer')
const { pathfinder, Movements } = require('mineflayer-pathfinder')
const { host, port, reconnectDelayMs, getRuntimeConfig } = require('./config')
const { sleep } = require('./utils')
const { gatherResource, countTargetItems } = require('./resources')
const { deliverItems, waitForToolFromPlayer } = require('./service')
const { updateBotState } = require('./state')

function createWorker(worker) {
  connectWorker(worker)
}

function connectWorker(worker) {
  const bot = mineflayer.createBot({
    host,
    port,
    username: worker.username
  })

  worker.bot = bot
  worker.pausedForTools = false
  worker.waitingForTool = false
  worker.running = false
  worker.reconnectScheduled = false
  updateBotState(worker.username, {
    role: worker.role,
    connection: 'connecting',
    action: 'connecting to server',
    paused: false,
    waitingForTool: false,
    lastError: ''
  })

  bot.loadPlugin(pathfinder)

  bot.once('spawn', () => {
    const mcData = require('minecraft-data')(bot.version)
    const movements = new Movements(bot, mcData)

    movements.maxDropDown = 2
    movements.canDig = true
    movements.allow1by1towers = false
    movements.scafoldingBlocks = []

    worker.mcData = mcData
    bot.pathfinder.setMovements(movements)

    console.log(`[${worker.username}] spawned as ${worker.role} worker`)
    updateBotState(worker.username, {
      connection: 'online',
      action: 'spawned and ready'
    })

    if (!worker.running) {
      worker.running = true
      startWorkerLoop(worker, bot)
    }
  })

  bot.on('chat', async (username, message) => {
    if (username !== getRuntimeConfig().playerUsername) return

    const command = message.trim().toLowerCase()

    if (command === 'tools') {
      worker.pausedForTools = true
      updateBotState(worker.username, { paused: true, waitingForTool: true, action: 'tools command received' })

      try {
        await waitForToolFromPlayer(worker)
      } catch (err) {
        console.log(`[${worker.username}] tools mode error: ${err.message}`)
      }
    }

    if (command === 'mine') {
      worker.pausedForTools = false
      worker.waitingForTool = false
      updateBotState(worker.username, { paused: false, waitingForTool: false, action: 'returning to work' })
      console.log(`[${worker.username}] returning to work`)
    }
  })

  bot.on('playerCollect', (collector, collected) => {
    if (collector !== bot.entity) return
    if (collected?.metadata?.[7]?.itemId != null) {
      updateBotState(worker.username, { action: 'picked up an item' })
      console.log(`[${worker.username}] picked up an item`)
    }
  })

  bot.on('error', err => {
    updateBotState(worker.username, { connection: 'error', lastError: err.message, action: 'connection error' })
    console.log(`[${worker.username}] error: ${err.message}`)
  })

  bot.on('kicked', reason => {
    const details = typeof reason === 'string' ? reason : JSON.stringify(reason)
    updateBotState(worker.username, { connection: 'kicked', lastError: details, action: 'kicked from server' })
    console.log(`[${worker.username}] kicked: ${details}`)
  })

  bot.on('end', () => {
    updateBotState(worker.username, { connection: 'offline', action: 'disconnected from server' })
    console.log(`[${worker.username}] disconnected`)
    worker.running = false
    scheduleReconnect(worker)
  })
}

async function startWorkerLoop(worker, bot) {
  while (worker.bot === bot) {
    try {
      if (!bot.entity) {
        updateBotState(worker.username, { connection: 'loading', action: 'waiting for entity data' })
        await sleep(1000)
        continue
      }

      if (worker.pausedForTools) {
        updateBotState(worker.username, { paused: true, waitingForTool: worker.waitingForTool, inventoryCount: countTargetItems(worker), action: 'paused and waiting' })
        await sleep(1000)
        continue
      }

      const inventoryCount = countTargetItems(worker)
      updateBotState(worker.username, {
        connection: 'online',
        paused: false,
        waitingForTool: worker.waitingForTool,
        inventoryCount,
        action: 'working'
      })

      if (inventoryCount >= getRuntimeConfig().deliveryAmount) {
        await deliverItems(worker)
      } else {
        await gatherResource(worker)
      }
    } catch (err) {
      updateBotState(worker.username, { lastError: err.message, action: 'loop error' })
      console.log(`[${worker.username}] loop error: ${err.message}`)
      await sleep(1500)
    }

    await sleep(500)
  }
}

function scheduleReconnect(worker) {
  if (worker.reconnectScheduled) return

  worker.reconnectScheduled = true

  setTimeout(() => {
    worker.reconnectScheduled = false
    updateBotState(worker.username, { connection: 'reconnecting', action: 'reconnecting to server' })
    console.log(`[${worker.username}] reconnecting...`)
    connectWorker(worker)
  }, reconnectDelayMs)
}

module.exports = {
  createWorker
}
