async function equipBestTool(worker) {
  const { bot, toolSuffix } = worker
  if (!toolSuffix) return false

  const materials = ['netherite', 'diamond', 'iron', 'stone', 'wooden', 'golden']

  for (const material of materials) {
    const tool = bot.inventory.items().find(item => item.name === `${material}${toolSuffix}`)
    if (!tool) continue

    if (bot.heldItem?.type === tool.type) return true

    try {
      await bot.equip(tool, 'hand')
      console.log(`[${worker.username}] equipped ${tool.name}`)
      return true
    } catch (err) {
      console.log(`[${worker.username}] couldn't equip ${tool.name}: ${err.message}`)
    }
  }

  return false
}

module.exports = {
  equipBestTool
}
