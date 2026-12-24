import i18n from '@/i18n'

const WRITE_TIMEOUT_MS = 5000

export interface WriteResult {
  parameter: string
  success: boolean
  /** The reason Talos gave for a failure. */
  error?: string
}

interface PendingWrite {
  parameter: string
  timer: ReturnType<typeof setTimeout>
  resolve: () => void
  reject: (error: Error) => void
}

/**
 * Writes that wait for their result, in the order they were sent. Talos handles the commands of
 * one connection one at a time (handle_commands in its src/api/websocket/control_handler.py), so
 * results arrive in that order too, and a result belongs to the oldest write of its parameter.
 */
export class PendingWrites {
  private writes: PendingWrite[] = []

  /** Settles with the result of the write that was just sent. */
  waitForResult(parameter: string): Promise<void> {
    return new Promise((resolve, reject) => {
      // A write that timed out keeps its place, so that its late result cannot settle the next
      // write of the same parameter.
      const timer = setTimeout(() => {
        reject(new Error(i18n.global.t('deviceControl.writeError.timeout')))
      }, WRITE_TIMEOUT_MS)
      this.writes.push({ parameter, timer, resolve, reject })
    })
  }

  settle(result: WriteResult): void {
    const index = this.writes.findIndex((write) => write.parameter === result.parameter)
    const [write] = index === -1 ? [] : this.writes.splice(index, 1)
    if (!write) return

    clearTimeout(write.timer)
    if (result.success) {
      write.resolve()
    } else {
      write.reject(new Error(result.error || i18n.global.t('deviceControl.writeError.noReason')))
    }
  }

  /** The connection is gone, and the results with it: each write may or may not have been applied. */
  failAll(): void {
    const writes = this.writes
    this.writes = []
    for (const { timer, reject } of writes) {
      clearTimeout(timer)
      reject(new Error(i18n.global.t('deviceControl.writeError.connectionClosed')))
    }
  }
}
