import { RejoinEvent } from "../../src/events/rejoinevent"
import { EventUtil } from "../../src/events/eventutil"
import { TrialBudget, TRIAL_LIMIT } from "../../src/utils/trial-budget"

beforeEach(() => localStorage.clear())

test("spends ten times, persists across reload, and separates players and matches", () => {
  const first = new TrialBudget("match", "seat-1", localStorage)
  for (let count = 1; count <= TRIAL_LIMIT; count++)
    expect(first.spend()).toBe(count)
  expect(first.spend()).toBeUndefined()
  const refreshed = new TrialBudget("match", "seat-1", localStorage)
  expect(refreshed.remaining).toBe(0)
  expect(refreshed.spend()).toBeUndefined()
  expect(new TrialBudget("match", "seat-2", localStorage).remaining).toBe(
    TRIAL_LIMIT
  )
  expect(new TrialBudget("rematch", "seat-1", localStorage).remaining).toBe(
    TRIAL_LIMIT
  )
})

test("replaying earlier messages cannot refund attempts or exceed the cap", () => {
  const budget = new TrialBudget("match", "seat-1")
  const event = new RejoinEvent("", "", undefined, 4)
  const received = EventUtil.fromSerialised(
    EventUtil.serialise(event)
  ) as RejoinEvent
  expect(received.recoveryId).toBeUndefined()
  budget.merge(received.trialCount)
  budget.merge(3)
  budget.merge(11)
  budget.merge(7.5)
  expect(budget.remaining).toBe(6)
  expect(budget.spend()).toBe(5)
})
