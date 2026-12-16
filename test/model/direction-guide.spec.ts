import { Vector3 } from "three"
import { State, type Ball } from "../../src/model/ball"
import { predictDirections } from "../../src/model/direction-guide"
import { R } from "../../src/model/physics/constants"
import type { Table } from "../../src/model/table"
import { TableGeometry } from "../../src/view/tablegeometry"
import { PocketGeometry } from "../../src/view/pocketgeometry"

const ball = (x: number, y: number, state = State.Stationary) =>
  ({
    pos: new Vector3(x, y, 0),
    onTable: () => state !== State.InPocket,
  }) as Ball

const table = (...balls: Ball[]) => ({ cueball: balls[0], balls }) as Table

beforeEach(() => {
  TableGeometry.configureForRule("eightball")
  PocketGeometry.scaleToRadius(R)
})

test("head-on contact has a target direction but no cue-ball direction", () => {
  const result = predictDirections(table(ball(0, 0), ball(0.55, 0)), 0)!
  expect(result.center.x).toBeCloseTo(0.55 - 2 * R)
  expect(result.contact?.x).toBeCloseTo(0.55 - R)
  expect(result.targetDirection?.toArray()).toEqual([1, 0])
  expect(result.cueDirection).toBeUndefined()
})

test("glancing impact points both balls in perpendicular directions", () => {
  const result = predictDirections(table(ball(0, 0), ball(0.55, R)), 0)!
  expect(result.cueDirection?.length()).toBeCloseTo(1)
  expect(result.targetDirection!.dot(result.cueDirection!)).toBeCloseTo(0)
  expect(result.targetDirection?.y).toBeGreaterThan(0)
  expect(result.cueDirection?.y).toBeLessThan(0)
})

test("cushion wins over a farther object and mirrors the direction without power or spin", () => {
  const result = predictDirections(
    table(ball(-0.3, 0), ball(-0.3, 0.2, State.InPocket)),
    Math.PI / 2
  )!
  expect(result.center.y).toBeCloseTo(TableGeometry.tableY)
  expect(result.rebound?.y).toBeCloseTo(-1)
  expect(result.target).toBeUndefined()
})

test("the open mouth of a side pocket is not treated as a rail", () => {
  const result = predictDirections(table(ball(0, 0)), Math.PI / 2)!
  expect(result.center.y).toBeGreaterThan(TableGeometry.tableY)
  expect(result.rebound).toBeUndefined()
})
