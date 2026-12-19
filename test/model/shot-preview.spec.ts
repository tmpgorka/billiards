import { Vector3 } from "three"
import { Ball } from "../../src/model/ball"
import { Table } from "../../src/model/table"
import { previewShot } from "../../src/model/shot-preview"
import { TableGeometry } from "../../src/view/tablegeometry"
import { PocketGeometry } from "../../src/view/pocketgeometry"
import { R } from "../../src/model/physics/constants"
import { Session } from "../../src/network/client/session"
import { initDom } from "../view/dom"

const step = 1 / 512
function makeTable() {
  initDom()
  Session.init("player", "小明", "preview", false)
  TableGeometry.configureForRule("eightball")
  PocketGeometry.scaleToRadius(R)
  Ball.id = 0
  const table = new Table([
    new Ball(new Vector3(0, 0, 0)),
    new Ball(new Vector3(0.32, R / 2, 0)),
  ])
  table.cue.aim.angle = 0
  table.cue.aim.power = 1.6
  return table
}

test.each([
  [0, 0.4, 0],
  [0, -0.4, 0],
  [-0.35, 0, 0],
  [0.35, 0, 0],
  [0.25, 0.2, 0.35],
])(
  "preview matches live shot at offset %f,%f and elevation %f",
  (x, y, elevation) => {
    const table = makeTable()
    const aim = table.cue.aim
    aim.offset.set(x, y, 0)
    aim.elevation = elevation
    const before = table.serialise()
    const id = Ball.id
    const result = previewShot(table, aim.power, step)
    expect(table.serialise()).toEqual(before)
    expect(table.outcome).toHaveLength(0)
    expect(Ball.id).toEqual(id)
    expect(result.target.length).toBeGreaterThan(1)
    table.hit()
    for (let i = 0; !table.outcome.length && i < 1024; i++) table.advance(step)
    for (let j = 1; j < 0.6 / step; j++) table.advance(step)
    for (const [ball, path] of [
      [table.cueball, result.cue],
      [table.balls[1], result.target],
    ] as const) {
      const end = path[path.length - 1]
      expect(end.x).toBeCloseTo(ball.pos.x, 5)
      expect(end.y).toBeCloseTo(ball.pos.y, 5)
    }
  }
)

test("weak shots stop before the target and spin changes the rebound", () => {
  const table = makeTable()
  expect(previewShot(table, 0.05, step).center).toBeUndefined()
  table.cue.aim.angle = Math.PI / 2
  table.cueball.pos.x = -0.4
  table.cue.aim.offset.x = -0.4
  const left = previewShot(table, 1.8, step)
  table.cue.aim.offset.x = 0.4
  const right = previewShot(table, 1.8, step)
  expect(left.cue[left.cue.length - 1].x).not.toBeCloseTo(
    right.cue[right.cue.length - 1].x,
    2
  )
})
