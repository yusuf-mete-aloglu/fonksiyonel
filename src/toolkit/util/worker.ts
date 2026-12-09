import { ToolError } from './shared'
import type { Operation, Product, WorkerMessage } from './protocol'

export function inWorker(operation: Operation, signal: AbortSignal): Promise<Product> {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./operation.worker.ts', import.meta.url), { type: 'module' })
    const onAbort = () => {
      cleanup()
      reject(signal.reason)
    }
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new ToolError('İşlem zaman sınırını aştı. Daha küçük bir girdi deneyin.',
        'The operation timed out. Try a smaller input.'))
    }, operation.action === 'regex' ? 1200 : 30_000)
    function cleanup() {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      worker.terminate()
    }
    signal.addEventListener('abort', onAbort, { once: true })
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      cleanup()
      const message = event.data
      if ('product' in message) resolve(message.product)
      else reject(message.turkish ? new ToolError(message.turkish, message.error) : new Error(message.error))
    }
    worker.onerror = () => {
      cleanup()
      reject(new ToolError('İşlem motoru yüklenemedi. İlk çalıştırmada internet bağlantısı gerekebilir.',
        'The processing engine could not load. An internet connection may be needed on first use.'))
    }
    try {
      worker.postMessage(operation, operation.action === 'qr-read' ? [operation.data.buffer] : [])
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}
