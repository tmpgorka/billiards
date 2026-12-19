import type { TurnHistory } from "../utils/turn-usage"
import type { Table } from "../model/table"

export type Position = { x: number; y: number; z: number }

/** Optional SCORE payload, in table/player order (not the sender's perspective). */
export interface SettledMatch {
  shotId?: string
  turnHistory?: TurnHistory
  table: ReturnType<Table["serialise"]>
  pocketed: number[]
  p1type: number
  placeBall?: true
  placement?: Position
  snooker?: { targetIsRed: boolean; previousPotRed: boolean }
}
