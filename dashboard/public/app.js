const botsGrid = document.getElementById('botsGrid')
const configForm = document.getElementById('configForm')
const refreshButton = document.getElementById('refreshButton')
const statusMessage = document.getElementById('statusMessage')

let pollingHandle = null

refreshButton.addEventListener('click', () => {
  loadStatus()
})

configForm.addEventListener('submit', async event => {
  event.preventDefault()

  const form = new FormData(configForm)
  const payload = {
    playerUsername: String(form.get('playerUsername') || ''),
    deliveryAmount: Number(form.get('deliveryAmount')),
    chestArea: {
      x: Number(form.get('chestX')),
      y: Number(form.get('chestY')),
      z: Number(form.get('chestZ')),
      searchRadius: Number(form.get('searchRadius')),
      arriveRange: Number(form.get('arriveRange'))
    }
  }

  const response = await fetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })

  if (!response.ok) {
    setMessage('Failed to save settings.', true)
    return
  }

  setMessage('Settings saved live.')
  await loadStatus()
})

async function loadStatus() {
  try {
    const response = await fetch('/api/status')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const data = await response.json()
    renderConfig(data.config)
    renderBots(data.bots)
    setMessage(`Last refresh: ${new Date().toLocaleTimeString()}`)
  } catch (error) {
    setMessage(`Dashboard could not reach the API: ${error.message}`, true)
  }
}

function renderConfig(config) {
  configForm.playerUsername.value = config.playerUsername
  configForm.deliveryAmount.value = config.deliveryAmount
  configForm.chestX.value = config.chestArea.x
  configForm.chestY.value = config.chestArea.y
  configForm.chestZ.value = config.chestArea.z
  configForm.searchRadius.value = config.chestArea.searchRadius
  configForm.arriveRange.value = config.chestArea.arriveRange
}

function renderBots(bots) {
  botsGrid.innerHTML = ''

  for (const bot of bots) {
    const card = document.createElement('article')
    card.className = 'rounded-[24px] border border-slate-200 bg-gradient-to-br from-white to-sand/30 p-5'

    card.innerHTML = `
      <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div class="flex items-center gap-3">
            <h3 class="text-xl font-bold text-slatepine">${bot.username}</h3>
            <span class="rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${connectionClass(bot.connection)}">${bot.connection}</span>
          </div>
          <p class="mt-2 text-sm text-slate-600">Role: <span class="font-semibold text-slate-800">${bot.role}</span></p>
          <p class="mt-1 text-sm text-slate-600">Action: <span class="font-semibold text-slate-800">${bot.action}</span></p>
          <p class="mt-1 text-sm text-slate-600">Inventory target items: <span class="font-semibold text-slate-800">${bot.inventoryCount}</span></p>
          <p class="mt-1 text-sm text-slate-600">Waiting for tool: <span class="font-semibold text-slate-800">${bot.waitingForTool ? 'yes' : 'no'}</span></p>
          <p class="mt-1 text-sm text-slate-600">Last update: <span class="font-semibold text-slate-800">${new Date(bot.lastUpdate).toLocaleTimeString()}</span></p>
          <p class="mt-2 text-sm ${bot.lastError ? 'text-red-700' : 'text-slate-500'}">${bot.lastError || 'No recent errors.'}</p>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <button data-command="pause" data-username="${bot.username}" class="command rounded-2xl bg-slatepine px-3 py-2 text-sm font-semibold text-white">Pause</button>
          <button data-command="resume" data-username="${bot.username}" class="command rounded-2xl bg-moss px-3 py-2 text-sm font-semibold text-white">Resume</button>
          <button data-command="tools" data-username="${bot.username}" class="command rounded-2xl bg-ember px-3 py-2 text-sm font-semibold text-white">Tools</button>
        </div>
      </div>
    `

    botsGrid.appendChild(card)
  }

  document.querySelectorAll('.command').forEach(button => {
    button.addEventListener('click', async event => {
      const username = event.currentTarget.dataset.username
      const command = event.currentTarget.dataset.command
      await sendWorkerCommand(username, command)
    })
  })
}

async function sendWorkerCommand(username, command) {
  const response = await fetch(`/api/workers/${encodeURIComponent(username)}/command`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command })
  })

  if (!response.ok) {
    setMessage(`Failed to send "${command}" to ${username}.`, true)
    return
  }

  setMessage(`Sent "${command}" to ${username}.`)
  await loadStatus()
}

function connectionClass(connection) {
  const map = {
    online: 'bg-green-100 text-green-800',
    connecting: 'bg-amber-100 text-amber-800',
    loading: 'bg-blue-100 text-blue-800',
    reconnecting: 'bg-orange-100 text-orange-800',
    offline: 'bg-slate-200 text-slate-800',
    error: 'bg-red-100 text-red-800',
    kicked: 'bg-red-100 text-red-800'
  }

  return map[connection] || 'bg-slate-200 text-slate-700'
}

function setMessage(message, isError = false) {
  statusMessage.textContent = message
  statusMessage.className = `mt-4 rounded-2xl px-4 py-3 text-sm ${isError ? 'bg-red-100 text-red-800' : 'bg-white/10 text-white/90'}`
}

loadStatus()
pollingHandle = setInterval(loadStatus, 2000)
