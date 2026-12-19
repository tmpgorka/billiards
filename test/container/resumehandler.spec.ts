import { Container } from "../../src/container/container"
import { ResumeHandler } from "../../src/container/resumehandler"
import { Aim } from "../../src/controller/aim"
import { End } from "../../src/controller/end"
import { PlaceBall } from "../../src/controller/placeball"
import { PlayShot } from "../../src/controller/playshot"
import { WatchAim } from "../../src/controller/watchaim"
import { EventUtil } from "../../src/events/eventutil"
import type { GameEvent } from "../../src/events/gameevent"
import { HitEvent } from "../../src/events/hitevent"
import { ScoreEvent } from "../../src/events/scoreevent"
import { StationaryEvent } from "../../src/events/stationaryevent"
import { Ball, State } from "../../src/model/ball"
import { Session } from "../../src/network/client/session"
import { Assets } from "../../src/view/assets"
import { initDom } from "../view/dom"

describe("settled multiplayer recovery", () => {
  let container: Container
  let handler: ResumeHandler

  const wire = <T extends GameEvent>(event: T, sender = "opponent"): T => {
    event.clientId = sender
    return EventUtil.fromSerialised(EventUtil.serialise(event)) as T
  }

  function setup(first: boolean) {
    initDom()
    Ball.id = 0
    Session.init("self", "Local", "table", false, false, false, false, 4, first)
    container = new Container({
      element: document.getElementById("viewP1"),
      log: () => {},
      assets: Assets.localAssets(),
      isSinglePlayer: false,
    })
    handler = new ResumeHandler({ container, first, tableId: "table" })
  }

  function snapshot(
    active: 0 | 1 | 2,
    shotId: string,
    score = 9,
    placeBall = false
  ) {
    const table = container.table.serialise()
    table.balls[1].pos.x = score / 10
    table.balls[2].pos.z = -1
    return wire(
      new ScoreEvent(score, 4, 3, active, undefined, {
        table,
        shotId,
        pocketed: [2],
        p1type: 1,
        placeBall: placeBall || undefined,
      })
    )
  }

  beforeEach(() => {
    localStorage.clear()
    setup(true)
  })

  it("publishes settled ball positions even if the score and turn do not change", () => {
    const broadcast = jest.fn()
    container.broadcast = broadcast
    container.updateScoreHud(4, 2, 0, 1, false)
    container.table.balls[2].state = State.InPocket
    container.sendScoreUpdate(4, 2, 0, 1, "Aim", "settled-shot")
    expect(broadcast).toHaveBeenCalledTimes(1)
    expect(wire(broadcast.mock.calls[0][0])).toMatchObject({
      p1: 4,
      p2: 2,
      active: 1,
      settled: { shotId: "settled-shot", pocketed: [2] },
    })
  })

  it("uses only the latest settled frame on refresh, with no historical cue hit", async () => {
    const hit = jest.spyOn(container.table, "hit")
    const marker = wire(handler.begin(), "self")
    expect(
      handler.receive(wire(new HitEvent(container.table.serialiseHit(), "a")))
    ).toEqual([])
    handler.receive(snapshot(2, "a", 5), "a-result")
    handler.receive(wire(new HitEvent(container.table.serialiseHit(), "b")))
    handler.receive(snapshot(1, "b", 9), "b-result")
    expect(handler.receive(marker)).toEqual([])
    await handler.whenReady()

    expect(hit).not.toHaveBeenCalled()
    expect(container.table.balls[1].pos.x).toBeCloseTo(0.9)
    expect(container.table.balls[2].state).toBe(State.InPocket)
    expect(Session.getInstance().orderedScoresForHud()).toEqual({
      p1: 9,
      p2: 4,
    })
    expect(container.rules.currentBreak).toBe(3)
    expect(container.controller).toBeInstanceOf(Aim)
    expect(container.table.cue.aimInputs?.isDisabled()).toBe(false)

    const live = wire(new HitEvent(container.table.serialiseHit(), "live"))
    expect(handler.receive(live)).toEqual([live])
  })

  it("maps the same score and next turn to player two's perspective", () => {
    setup(false)
    const marker = wire(handler.begin(), "self")
    handler.receive(snapshot(1, "a"))
    handler.receive(marker)
    expect(container.controller).toBeInstanceOf(WatchAim)
    expect(container.table.cue.aimInputs?.isDisabled()).toBe(true)
    expect(Session.getInstance().myScore()).toBe(4)
    expect(Session.getInstance().p1type).toBe(2)

    const nextMarker = wire(handler.begin(), "self")
    handler.receive(snapshot(2, "b", 11, true))
    handler.receive(nextMarker)
    expect(container.controller).toBeInstanceOf(PlaceBall)
    expect(container.table.cue.aimInputs?.isDisabled()).toBe(false)
  })

  it("restores from a reconnect gap that does not contain the saved message id", () => {
    const initial = wire(handler.begin(), "self")
    handler.receive(snapshot(2, "old"), "not-redelivered")
    handler.receive(initial)
    const marker = wire(handler.begin(), "self")
    handler.receive(wire(new HitEvent(container.table.serialiseHit(), "new")))
    handler.receive(snapshot(1, "new", 12), "new-state")
    handler.receive(marker)
    expect(container.controller).toBeInstanceOf(Aim)
    expect(container.table.balls[1].pos.x).toBeCloseTo(1.2)
    expect(Session.getInstance().myScore()).toBe(12)
  })

  it("waits for an interrupted opponent shot to settle instead of animating it", () => {
    const hit = jest.spyOn(container.table, "hit")
    const marker = wire(handler.begin(), "self")
    handler.receive(
      wire(new HitEvent(container.table.serialiseHit(), "pending"))
    )
    // A different shot's settlement arrives after the pending HIT.
    handler.receive(snapshot(2, "previous"))
    handler.receive(marker)
    expect(container.controller).toBeInstanceOf(WatchAim)
    expect(container.table.cue.aimInputs?.isDisabled()).toBe(true)
    const secondReconnect = wire(handler.begin(), "self")
    handler.receive(secondReconnect)
    handler.receive(snapshot(1, "pending", 13))
    expect(container.controller).toBeInstanceOf(Aim)
    expect(Session.getInstance().myScore()).toBe(13)
    expect(hit).not.toHaveBeenCalled()
  })

  it("does not animate an already-settled own shot or enable input after game over", () => {
    const hit = jest.spyOn(container.table, "hit")
    const marker = wire(handler.begin(), "self")
    handler.receive(
      wire(new HitEvent(container.table.serialiseHit(), "last"), "self")
    )
    handler.receive(snapshot(0, "last"))
    handler.receive(marker)
    expect(container.controller).toBeInstanceOf(End)
    expect(container.table.cue.aimInputs?.isDisabled()).toBe(true)
    expect(hit).not.toHaveBeenCalled()
  })

  it("settles the requested shot once without waiting for another animation frame", () => {
    container.table.cue.aim.power = 0.15
    const shot = new PlayShot(container, "current")
    container.updateController(shot)
    const settle = jest
      .spyOn(shot, "handleStationary")
      .mockReturnValue(new WatchAim(container))
    container.finishRequestedShot("previous")
    expect(settle).not.toHaveBeenCalled()
    container.finishRequestedShot("current")
    container.finishRequestedShot("current")
    expect(settle).toHaveBeenCalledTimes(1)
    expect(container.table.allStationary()).toBe(true)
    expect(container.controller).toBeInstanceOf(WatchAim)
  })

  it("settles only the interrupted own shot using the fixed physics step", () => {
    const hit = jest.spyOn(container.table, "hit")
    const settle = jest
      .spyOn(PlayShot.prototype, "handleStationary")
      .mockImplementation(() => new WatchAim(container))
    const marker = wire(handler.begin(), "self")
    handler.receive(
      wire(
        new ScoreEvent(0, 0, 0, 1, undefined, {
          table: container.table.serialise(),
          pocketed: [],
          shotId: "previous",
          p1type: 0,
        })
      )
    )
    const shot = container.table.serialiseHit()
    shot.aim.power = 0.15
    handler.receive(wire(new HitEvent(shot, "pending"), "self"))
    handler.receive(marker)
    expect(hit).toHaveBeenCalledTimes(1)
    expect(settle).toHaveBeenCalledWith(expect.any(StationaryEvent))
    expect(container.controller).toBeInstanceOf(WatchAim)
    settle.mockRestore()
  })
})
