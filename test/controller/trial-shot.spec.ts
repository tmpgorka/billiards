import { Vector3 } from "three"
import type { Container } from "../../src/container/container"
import { PlayShot } from "../../src/controller/playshot"
import { TrialFrame } from "../../src/controller/trial-shot"
import { HitEvent } from "../../src/events/hitevent"
import { State } from "../../src/model/ball"
import type { Table } from "../../src/model/table"
import { Session } from "../../src/network/client/session"

test("discarding a preview restores the previous position and pocket state", () => {
  const pos = new Vector3(0.2, 0.45, 0)
  const ball = {
    pos,
    vel: new Vector3(),
    rvel: new Vector3(),
    state: State.Stationary,
  }
  const pocketed = {
    pos: new Vector3(0.4, 0.5, -0.5),
    vel: new Vector3(),
    rvel: new Vector3(),
    state: State.InPocket,
  }
  const outcome: unknown[] = []
  const table = {
    balls: [ball, pocketed],
    cueball: ball,
    outcome,
    time: 15,
    serialise: () => ({ balls: [ball.pos.clone(), pocketed.pos.clone()] }),
    shortSerialise: () => [0.2, 0.45, 0.4, 0.5],
    updateFromSerialised: ({ balls }: { balls: Vector3[] }) => {
      ball.pos.copy(balls[0])
      pocketed.pos.copy(balls[1])
    },
    updateBallMesh: jest.fn(),
  } as unknown as Table
  const saved = new TrialFrame(table)
  ball.pos.set(0.7, 0.8, -0.5)
  ball.state = State.InPocket
  table.outcome = []
  table.time = 500
  saved.restore()
  expect(ball.pos.toArray()).toEqual([0.2, 0.45, 0])
  expect(ball.state).toBe(State.Stationary)
  expect(pocketed.state).toBe(State.InPocket)
  expect(table.outcome).toBe(outcome)
  expect(table.time).toBe(15)
})

test("a trial has no official hit, scoring, or history until accepted, then uses the settled result once", () => {
  Session.init("host", "試打者", "table", false)
  const controller = { name: "Aim" }
  const update = jest.fn(() => controller)
  const hitPhysics = jest.fn()
  const decide = jest.fn()
  const sendEvent = jest.fn()
  const sendScoreUpdate = jest.fn()
  const updateBreak = jest.fn()
  const view = { camera: { mode: 1, aimzView: 1 } }
  const fixture = {
    table: {
      cueball: {},
      hit: hitPhysics,
      outcome: [],
      proximityIndicator: { hide: jest.fn() },
      cue: { aim: { power: 1 }, showHelper: jest.fn(), aimAtNext: jest.fn() },
    },
    sound: {},
    view,
    trialControls: { decide, clear: jest.fn() },
    updateController: jest.fn((next) => {
      fixture.controller = next
    }),
    controller,
    rules: {
      update,
      nextCandidateBall: jest.fn(),
      isPartOfBreak: jest.fn(),
      isEndOfGame: jest.fn(),
    },
    sendEvent,
    sendScoreUpdate,
    inferActivePlayer: () => 1,
    recorder: { updateBreak },
  }
  const initialPositions = [0.3, 0.4]
  const event = new HitEvent({}, "trial-that-becomes-official")
  const shot = new PlayShot(fixture as unknown as Container, event.shotId, {
    frame: { initialPositions } as TrialFrame,
    hitEvent: event,
  })
  fixture.controller = shot
  expect(shot.handleStationary(null)).toBe(shot)
  expect(sendEvent).not.toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
  expect(updateBreak).not.toHaveBeenCalled()
  const accept = decide.mock.calls[0][0]
  accept()
  accept()
  expect(sendEvent).toHaveBeenCalledTimes(1)
  expect(sendEvent).toHaveBeenCalledWith(event, initialPositions)
  expect(hitPhysics).toHaveBeenCalledTimes(1)
  expect(sendScoreUpdate).toHaveBeenCalledTimes(1)
  expect(updateBreak).toHaveBeenCalledTimes(1)
  expect(fixture.controller).toBe(controller)
})
