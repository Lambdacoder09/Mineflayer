const host = 'localhost'
const port = 4000
const workerStartupDelayMs = 1500
const reconnectDelayMs = 5000
const dashboardApiPort = 3001

const runtimeConfig = {
  playerUsername: 'ned',
  deliveryAmount: 10,
  chestArea: {
    x: -144,
    y: 64,
    z: -272,
    searchRadius: 4,
    arriveRange: 2
  }
}

const workers = [
  ...createWorkers('WoodBot', 1, {
    role: 'wood',
    itemNames: ['oak_log', 'spruce_log', 'birch_log', 'jungle_log', 'acacia_log', 'dark_oak_log', 'mangrove_log', 'cherry_log'],
    toolSuffix: '_axe'
  }),
  ...createWorkers('StoneBot', 1, {
    role: 'stone',
    itemNames: ['cobblestone', 'stone', 'raw_iron', 'iron_ore', 'deepslate_iron_ore'],
    toolSuffix: '_pickaxe'
  })
]

function createWorkers(baseName, count, config) {
  return Array.from({ length: count }, (_, index) => ({
    username: `${baseName}${index + 1}`,
    ...config
  }))
}

function getRuntimeConfig() {
  return {
    playerUsername: runtimeConfig.playerUsername,
    deliveryAmount: runtimeConfig.deliveryAmount,
    chestArea: { ...runtimeConfig.chestArea }
  }
}

function updateRuntimeConfig(nextConfig) {
  if (typeof nextConfig.playerUsername === 'string' && nextConfig.playerUsername.trim()) {
    runtimeConfig.playerUsername = nextConfig.playerUsername.trim()
  }

  if (Number.isFinite(nextConfig.deliveryAmount)) {
    runtimeConfig.deliveryAmount = Math.max(1, Math.floor(nextConfig.deliveryAmount))
  }

  if (nextConfig.chestArea && typeof nextConfig.chestArea === 'object') {
    const patch = nextConfig.chestArea

    if (Number.isFinite(patch.x)) runtimeConfig.chestArea.x = Math.floor(patch.x)
    if (Number.isFinite(patch.y)) runtimeConfig.chestArea.y = Math.floor(patch.y)
    if (Number.isFinite(patch.z)) runtimeConfig.chestArea.z = Math.floor(patch.z)
    if (Number.isFinite(patch.searchRadius)) runtimeConfig.chestArea.searchRadius = Math.max(1, Math.floor(patch.searchRadius))
    if (Number.isFinite(patch.arriveRange)) runtimeConfig.chestArea.arriveRange = Math.max(1, Math.floor(patch.arriveRange))
  }

  return getRuntimeConfig()
}

module.exports = {
  host,
  port,
  workerStartupDelayMs,
  reconnectDelayMs,
  dashboardApiPort,
  workers,
  getRuntimeConfig,
  updateRuntimeConfig
}
