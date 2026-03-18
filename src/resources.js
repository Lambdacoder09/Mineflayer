const { goals } = require('mineflayer-pathfinder')
const { sleep } = require('./utils')
const { safeGoto } = require('./navigation')
const { equipBestTool } = require('./tools')
const { waitForToolFromPlayer, collectNearbyDrops } = require('./service')
const { updateBotState } = require('./state')

const STONE_ZONE_MIN_Y = 5
const STONE_ZONE_MAX_Y = 30
const STRIP_MINE_TARGET_Y = 16
const STRIP_MINE_LENGTH = 12

async function gatherResource(worker) {
  if (worker.role === 'wood') {
    await gatherWood(worker)
    return
  }

  await gatherStone(worker)
}

async function gatherWood(worker) {
  const { bot } = worker
  updateBotState(worker.username, { action: 'searching for trees' })
  const hasTool = await equipBestTool(worker)
  if (!hasTool) {
    await waitForToolFromPlayer(worker)
    return
  }

  const logBlock = bot.findBlock({
    matching: block => block && block.name.includes('log'),
    maxDistance: 32
  })

  if (!logBlock) {
    updateBotState(worker.username, { action: 'no tree found nearby' })
    console.log(`[${worker.username}] no tree found`)
    await sleep(2000)
    return
  }

  await safeGoto(bot, new goals.GoalNear(
    logBlock.position.x,
    logBlock.position.y,
    logBlock.position.z,
    1
  ))

  updateBotState(worker.username, { action: 'cutting tree' })
  await cutFullTree(bot)
  await collectNearbyDrops(worker)
}

async function gatherStone(worker) {
  const { bot } = worker
  updateBotState(worker.username, { action: 'searching for exposed stone' })
  const hasTool = await equipBestTool(worker)
  if (!hasTool) {
    await waitForToolFromPlayer(worker)
    return
  }

  const stoneBlock = bot.findBlock({
    matching: block => isReachableStoneTarget(bot, block),
    maxDistance: 32
  })

  if (stoneBlock) {
    updateBotState(worker.username, { action: 'mining exposed stone' })
    await safeGoto(bot, new goals.GoalNear(
      stoneBlock.position.x,
      stoneBlock.position.y,
      stoneBlock.position.z,
      1
    ))

    await bot.dig(stoneBlock)
    await collectNearbyDrops(worker)
    return
  }

  const reachedZone = await descendToStripMineZone(worker)
  if (!reachedZone) {
    updateBotState(worker.username, { action: 'could not reach strip mine zone' })
    console.log(`[${worker.username}] no stone or iron found`)
    await sleep(2000)
    return
  }

  const stripMined = await stripMine(worker)
  if (!stripMined) {
    updateBotState(worker.username, { action: 'strip mining paused' })
    await sleep(1500)
  }
}

async function cutFullTree(bot) {
  const logs = []
  const blocks = bot.findBlocks({
    matching: block => block && block.name.includes('log'),
    maxDistance: 5,
    count: 50
  })

  for (const pos of blocks) {
    const block = bot.blockAt(pos)
    if (block) logs.push(block)
  }

  logs.sort((a, b) => b.position.y - a.position.y)

  for (const log of logs) {
    if (log) {
      await bot.dig(log)
    }
  }
}

function countTargetItems(worker) {
  return worker.bot.inventory.items()
    .filter(item => worker.itemNames.includes(item.name))
    .reduce((sum, item) => sum + item.count, 0)
}

function isMineableStone(name) {
  return name === 'stone' || name === 'cobblestone' || name === 'iron_ore' || name === 'deepslate_iron_ore'
}

function isReachableStoneTarget(bot, block) {
  if (!block || !block.position || !isMineableStone(block.name)) return false
  return hasOpenSide(bot, block)
}

function hasOpenSide(bot, block) {
  if (!block?.position) return false

  const offsets = [
    [0, 1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1]
  ]

  return offsets.some(([x, y, z]) => {
    const neighbor = bot.blockAt(block.position.offset(x, y, z))
    return !neighbor || neighbor.name === 'air' || neighbor.boundingBox === 'empty'
  })
}

async function descendToStripMineZone(worker) {
  const { bot } = worker
  if (!bot.entity?.position) {
    await sleep(1000)
    return false
  }

  const direction = getMineDirection(worker)

  console.log(`[${worker.username}] step mining to Y=${STRIP_MINE_TARGET_Y}`)
  updateBotState(worker.username, { action: `step mining to Y=${STRIP_MINE_TARGET_Y}` })

  for (let step = 0; step < 64; step++) {
    const currentY = Math.floor(bot.entity.position.y)
    if (currentY <= STRIP_MINE_TARGET_Y && currentY >= STONE_ZONE_MIN_Y) {
      return true
    }

    const nearbyStone = bot.findBlock({
      matching: block => isReachableStoneTarget(bot, block),
      maxDistance: 6
    })

    if (nearbyStone?.position) {
      await safeGoto(bot, new goals.GoalNear(
        nearbyStone.position.x,
        nearbyStone.position.y,
        nearbyStone.position.z,
        1
      ))
      await bot.dig(nearbyStone)
      await collectNearbyDrops(worker)
      return true
    }

    const currentPosition = bot.entity?.position
    if (!currentPosition) {
      return false
    }

    const base = currentPosition.floored()
    const nextFloor = bot.blockAt(base.offset(direction.x, -1, direction.z))
    const nextFeet = bot.blockAt(base.offset(direction.x, 0, direction.z))
    const nextHead = bot.blockAt(base.offset(direction.x, 1, direction.z))

    if (!nextFloor?.position) {
      console.log(`[${worker.username}] step mining paused because the next floor block is unavailable`)
      return false
    }

    if (hasNearbyLava(bot, nextFloor.position)) {
      console.log(`[${worker.username}] step mining stopped to avoid lava`)
      updateBotState(worker.username, { action: 'step mining stopped for lava safety' })
      return false
    }

    try {
      await digIfNeeded(bot, nextHead)
      await digIfNeeded(bot, nextFeet)
      await digIfNeeded(bot, nextFloor)

      await safeGoto(bot, new goals.GoalNear(
        nextFloor.position.x,
        nextFloor.position.y + 1,
        nextFloor.po