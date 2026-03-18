function findNearbyItem(bot, maxDistance) {
  let closest = null
  let bestDistance = Infinity

  for (const entity of Object.values(bot.entities)) {
    if (entity.name !== 'item' || !entity.position) continue

    const distance = bot.entity.position.distanceTo(entity.position)
    if (distance <= maxDistance && distance < bestDistance) {
      closest = entity
      bestDistance = distance
    }
  }

  return closest
}

module.exports = {
  findNearbyItem
}
