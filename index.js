const { workers, workerStartupDelayMs } = require('./src/config')
const { createWorker } = require('./src/worker')
const { sleep } = require('./src/utils')
const { startApiServer } = require('./src/api')

startApiServer()

async function bootstrap() {
  for (const worker of workers) {
    createWorker(worker)
    await sleep(workerStartupDelayMs)
  }
}

bootstrap().catch(err => {
  console.error('Bootstrap error:', err.message)
})
