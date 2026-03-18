const { getRuntimeConfig } = require('./config')
const { sleep } = require('./utils')
const { goToChestArea } = require('./navigation')
const { findNearbyItem } = require('./items')
const { safeGoto } = require('./navigation')
const { goals } = require('mineflayer-pathfinder')
const { depositItemsInNearbyChest, takeToolFromNearbyChest, hasRequiredTool } = require('./chests')
const { equipBestTool } = require('./tools')
const { updateBotState } = require('./state')

let serviceQueue = Promise.resolve()

async function deliverItems(worker) {
  console.log(`[${worker.username}] delivering ${worker.role}`)
  updateBotState(worker.username, { action: 'delivering items to chest area' })
  await withServiceTurn(worker, async () => {
    const canReachChestArea = await goToChestArea(worker)
    if (!canReachChestArea) return
    await depositItemsInNearbyChest(worker, getRuntimeConfig().deliveryAmount)
  })
}

async function waitForToolFromPlayer(worker) {
  const { bot } = worker

  if (!worker.waitingForTool) {
    worker.waitingForTool = true
    updateBotState(worker.username, { waitingForTool: true, action: 'waiting for tool at chest area' })
    console.log(`[${worker.username}] waiting near the chest area for a ${worker.toolSuffix.replace('_', '')}`)
  }

  await withServiceTurn(worker, async () => {
    const canReachChestArea = await goToChestArea(worker)
    if (!canReachChestArea) return
    await takeToolFromNearbyChest(worker)
    await collectNearbyDrops(worker)
    await equipBestTool(worker)
  })

  if (hasRequiredTool(worker)) {
    worker.waitingForTool = false
    updateBotState(worker.username, { waitingForTool: false, action: 'tool acquired and ready' })
    console.log(`[${worker.username}] got a tool and is ready to work`)
  } else {
    bot.pathfinder.setGoal(null)
    await sleep(1500)
  }
}

async function collectNearbyDrops(worker) {
  const { bot } = worker
  updateBotState(worker.username, { action: 'collecting nearby drops' })

  for (let i = 0; i < 8; i++) {
    const drop = findNearbyItem(bot, 8)
    if (!drop) return

    try {
      await safeGoto(bot, new goals.GoalNear(
        drop.position.x,
        drop.position.y,
        drop.position.z,
        1
      ))
      await sleep(400)
    } catch (err) {
      console.log(`[${worker.username}] couldn't reach dropped item: ${err.message}`)
    }
  }
}

async function withServiceTurn(worker, task) {
  const previous = serviceQueue
  let releaseQueue

  serviceQueue = new Promise(resolve => {
    releaseQueue = resolve
  })

  await previous

  try {
    return await task()
  } finally {
    worker.bot.pathfinder.setGoal(null)
    updateBotState(worker.username, {
      paused: worker.pausedForTools,
      waitingForTool: worker.waitingForTool,
      inventoryCount: worker.bot ? worker.bot.inventory.items().filter(item => worker.itemNames.includes(item.name)).reduce((sum, item) => sum + item.count, 0) : 0
    })
    releaseQueue()
  }
}

module.exports = {
  deliverItems,
  waitForToolFromPlayer,
  collectNearbyDrops
}
