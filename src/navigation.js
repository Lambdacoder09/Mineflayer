const { goals } = require('mineflayer-pathfinder')
const { getRuntimeConfig } = require('./config')
const { updateBotState } = require('./state')

async function safeGoto(bot, goal) {
  await bot.pathfinder.goto(goal)
}

async function goToPlayer(worker) {
  const { bot } = worker
  const { playerUsername } = getRuntimeConfig()
  console.log(`[${worker.username}] coming to ${playerUsername}`)
  updateBotState(worker.username, { action: `moving to ${playerUsername}` })

  const ranges = [1, 2, 3]

  for (const range of ranges) {
    const target = bot.players[playerUsername]?.entity
    if (!target) {
      console.log(`[${worker.username}] can't see player`)
      return false
    }

    try {
      await safeGoto(bot, new goals.GoalNear(
        Math.floor(target.position.x),
        Math.floor(target.position.y),
        Math.floor(target.position.z),
        range
      ))

      if (isNearEntity(bot, target, range + 1)) {
        return true
      }
    } catch (err) {
      console.log(`[${worker.username}] couldn't reach ${playerUsername} with range ${range}: ${err.message}`)
    }
  }

  const target = bot.players[playerUsername]?.entity
  return Boolean(target && isNearEntity(bot, target, 4))
}

async function goToChestArea(worker) {
  const { bot } = worker
  const { chestArea } = getRuntimeConfig()

  console.log(`[${worker.username}] going to chest area`)
  updateBotState(worker.username, { action: 'moving to chest area' })

  try {
    await safeGoto(bot, new goals.GoalNear(
      chestArea.x,
      chestArea.y,
      chestArea.z,
      chestArea.arriveRange
    ))
    return true
  } catch (err) {
    console.log(`[${worker.username}] couldn't reach chest area: ${err.message}`)
    return false
  }
}

function isNearEntity(bot, entity, maxDistance) {
  if (!bot.entity?.position || !entity?.position) return false
  return bot.entity.position.distanceTo(entity.position) <= maxDistance
}

module.exports = {
  safeGoto,
  goToPlayer,
  goToChestArea
}
