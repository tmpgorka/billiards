import { Container } from "../../src/container/container"
import { EventUtil } from "../../src/events/eventutil"
import { ScoreEvent } from "../../src/events/scoreevent"
import { Session } from "../../src/network/client/session"
import { usageLabel, readTurnHistory } from "../../src/utils/turn-usage"
import { Assets } from "../../src/view/assets"
import { initDom } from "../view/dom"

test("the opponent sees a whole visit, not individual shots or lifetime totals", () => {
  initDom()
  localStorage.clear()
  Session.init("self", "小明", "table", false, false, false, false, 4, true)
  const c = new Container({
    element: document.getElementById("viewP1"),
    log: () => {},
    assets: Assets.localAssets(),
    isSinglePlayer: false,
    friendRoom: true,
    trialShots: true,
    advancedAim: true,
    guideLimit: 3,
  })
  const send = jest.fn()
  c.broadcast = send
  const score = (active: 1 | 2, id: string) => {
    c.sendScoreUpdate(0, 0, 0, active, active === 1 ? "Aim" : "WatchAim", id)
    const event = send.mock.calls[send.mock.calls.length - 1][0]
    return (EventUtil.fromSerialised(EventUtil.serialise(event)) as ScoreEvent)
      .settled!.turnHistory!
  }
  c.trialBudget!.spend()
  expect(score(1, "pot")[1]).toBeUndefined()
  c.trialBudget!.spend()
  c.guideBudget!.spend()
  const first = score(2, "miss")
  expect(usageLabel(first[1]!.last)).toBe("試打 ×2 · 預測 ×1")
  c.restoreTurnHistory(first)
  expect(score(1, "pot2")[1]).toEqual(first[1])
  expect(usageLabel(score(2, "miss2")[1]!.last)).toBe("未使用道具")
  c.guideBudget!.spend()
  expect(usageLabel(score(2, "miss3")[1]!.last)).toBe("預測 ×1")
})

test("ignore invalid turn counts from a restored snapshot", () => {
  expect(
    readTurnHistory({
      1: { total: { trials: 0, guides: 1 }, last: { trials: 2, guides: 1 } },
    })
  ).toEqual({})
})
