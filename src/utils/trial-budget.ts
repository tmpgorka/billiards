export const TRIAL_LIMIT = 10

/** A monotonically increasing count for one seat in one room. */
export class TrialBudget {
  private used = 0
  private readonly key: string

  constructor(
    room: string,
    seat: string,
    private readonly storage?: Storage
  ) {
    this.key = `trial-shots:${room}:${seat}`
    this.merge(this.read())
  }

  get remaining(): number {
    return TRIAL_LIMIT - this.used
  }

  spend(): number | undefined {
    this.merge(this.read())
    if (this.used >= TRIAL_LIMIT) return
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
      value <= TRIAL_LIMIT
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
