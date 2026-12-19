export const TRIAL_LIMIT = 10

export function trialLimit(value: string | null) {
  const count = Number(value)
  return Number.isSafeInteger(count) && count > 0 ? count : TRIAL_LIMIT
}

/** A monotonically increasing count for one seat in one room. */
export class TrialBudget {
  private used = 0
  private readonly key: string

  constructor(
    room: string,
    seat: string,
    private readonly storage?: Storage,
    private readonly limit = TRIAL_LIMIT,
    kind: "trial-shots" | "aim-guide" = "trial-shots"
  ) {
    this.key = `${kind}:${room}:${seat}`
    this.merge(this.read())
  }

  get spent(): number {
    return this.used
  }

  get remaining(): number {
    return this.limit - this.used
  }

  spend(): number | undefined {
    this.merge(this.read())
    if (this.used >= this.limit) return
    const count = this.used + 1
    this.merge(count)
    return count
  }

  merge(count: unknown): void {
    const stored = this.validCount(this.read()) ?? 0
    const next = Math.max(this.used, stored, this.validCount(count) ?? 0)
    if (next === this.used) return
    this.used = next
    try {
      this.storage?.setItem(this.key, String(next))
    } catch {
      // The attempt still counts in memory and on the table's message stream.
    }
  }

  private validCount(value: unknown): number | undefined {
    return typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= this.limit
      ? value
      : undefined
  }

  private read(): number {
    try {
      return Number(this.storage?.getItem(this.key) ?? 0)
    } catch {
      return 0
    }
  }
}
