export type Usage = { trials: number; guides: number }
type Turn = { total: Usage; last: Usage }
export type TurnHistory = Partial<Record<1 | 2, Turn>>

// Only advance the baseline on a handover. Consecutive pots, discarded
// practice shots and multiple previews all belong to the same visit.
export function completeTurn(
  history: TurnHistory,
  player: 1 | 2,
  total: Usage
): TurnHistory {
  const previous = history[player]?.total
  const last = {
    trials: Math.max(0, total.trials - (previous?.trials ?? 0)),
    guides: Math.max(0, total.guides - (previous?.guides ?? 0)),
  }
  return { ...history, [player]: { total, last } }
}

function valid(value: Usage) {
  return (
    value &&
    [value.trials, value.guides].every((n) => Number.isSafeInteger(n) && n >= 0)
  )
}

export function readTurnHistory(data?: TurnHistory): TurnHistory {
  const history: TurnHistory = {}
  for (const seat of [1, 2] as const) {
    const entry = data?.[seat]
    if (
      entry &&
      valid(entry.total) &&
      valid(entry.last) &&
      entry.last.trials <= entry.total.trials &&
      entry.last.guides <= entry.total.guides
    )
      history[seat] = entry
  }
  return history
}

export function usageLabel(usage: Usage) {
  const parts: string[] = []
  if (usage.trials) parts.push(`試打 ×${usage.trials}`)
  if (usage.guides) parts.push(`預測 ×${usage.guides}`)
  return parts.join(" · ") || "未使用道具"
}
