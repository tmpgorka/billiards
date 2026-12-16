import { Session } from "../network/client/session"
import type { SettledMatch } from "../events/settledmatch"

/** Snapshot of a settled turn boundary, persisted for post-refresh resume. */
export interface PendingHit {
  cueBallId: number
  angle: number
  power: number
  offset: { x: number; y: number; z: number }
  elevation: number
}

export interface ResumeEntry {
  tableId: string
  controller: string
  tablejson: unknown
  score: { p1: number; p2: number; b: number; active: number }
  p1type: number
  pendingHit?: PendingHit
  settled?: SettledMatch
  msgId?: string
}

/**
 * localStorage store for one turn-boundary snapshot per client, keyed
 * `resume.<clientId>`. No fallback handling: if storage is unavailable,
 * resume is unavailable and a fresh game starts as usual.
 */
export class ResumeStore {
  static noteMsgId(msgId?: string): void {
    if (msgId) {
      Session.getInstance().lastMsgId = msgId
    }
  }

  static save(entry: Omit<ResumeEntry, "msgId"> & { msgId?: string }): void {
    try {
      globalThis.localStorage?.setItem(
        ResumeStore.key(),
        JSON.stringify({
          ...entry,
          msgId: entry.msgId ?? Session.getInstance().lastMsgId,
        })
      )
    } catch {
      // The network snapshot still works without storage.
    }
  }

  static load(tableId: string): ResumeEntry | undefined {
    try {
      const raw = globalThis.localStorage?.getItem(ResumeStore.key())
      if (!raw) return undefined
      const entry = JSON.parse(raw) as ResumeEntry
      // The same client may have started a new table since this was written.
      return entry?.tableId === tableId ? entry : undefined
    } catch {
      return undefined
    }
  }

  static clear(): void {
    try {
      globalThis.localStorage?.removeItem(ResumeStore.key())
    } catch {
      // Storage can be disabled for this page.
    }
  }

  private static key(): string {
    return `resume.${Session.getInstance().clientId}`
  }
}
