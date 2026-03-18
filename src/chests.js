const { getRuntimeConfig } = require('./config')
const { sleep } = require('./utils')
const { updateBotState } = require('./state')

function findNearbyChestBlock(worker) {
  const { bot, mcData } = worker
  const { chestArea } = getRuntimeConfig()
  return bot.findBlock({
    matching: block => block && isSupportedChestBlock(block, mcData) && isInChestArea(block.position, chestArea),
    maxDistance: 32
  })
}

function isSupportedChestBlock(block, mcData) {
  return block.type === mcData.blocksByName.chest.id || block.type === mcData.blocksByName.trapped_chest.id
}

async function depositItemsInNearbyChest(worker, targetAmount) {
  const { bot } = worker
  const chestBlock = findNearbyChestBlock(worker)

  if (!chestBlock) {
    updateBotState(worker.username, { action: 'no chest found in chest area' })
    console.log(`[${worker.username}] no chest found near the chest area`)
    await sleep(1500)
    return
  }

  updateBotState(worker.username, { action: 'depositing items into chest' })
  const chest = await bot.openChest(chestBlock)
  let remaining = targetAmount

  try {
    for (const item of bot.inventory.items()) {
      if (!worker.itemNames.includes(item.name)) continue
      if (remaining <= 0) break

      const amount = Math.min(item.count, remaining)
      await chest.deposit(item.type, item.metadata, amount)
      remaining -= amount
    }
  } finally {
    chest.close()
  }
}

async function takeToolFromNearbyChest(worker) {
  const { bot, toolSuffix } = worker
  if (hasRequiredTool(worker)) return

  const chestBlock = findNearbyChestBlock(worker)
  if (!chestBlock) return

  updateBotState(worker.username, { action: 'taking tool from chest' })
  const chest = await bot.openChest(chestBlock)

  try {
    const materials = ['netherite', 'diamond', 'iron', 'stone', 'wooden', 'golden']

    for (const material of materials) {
      const chestItem = chest.containerItems().find(item => item.name === `${material}${toolSuffix}`)
      if (!chestItem) continue

      await chest.withdraw(chestItem.type, chestItem.metadata, 1)
      console.log(`[${worker.username}] took ${chestItem.name} from chest`)
      return
    }
  } finally {
    chest.close()
  }
}

function hasRequiredTool(worker) {
  const { bot, toolSuffix } = worker
  return bot.inventory.items().some(item => item.name.endsWith(toolSuffix))
}

function isInChestArea(position, chestArea) {
  return Math.abs(position.x - chestArea.x) <= chestArea.searchRadius &&
    Math.abs(position.y - chestArea.y) <= 2 &&
    Math.abs(position.z - chestArea.z) <= chestArea.searchRadius
}

module.exports = {
  depositItemsInNearbyChest,
  takeToolFromNearbyChest,
  hasRequiredTool,
  findNearbyChestBlock
}
