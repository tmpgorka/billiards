import { Vector2, Vector3 } from "three"
import { R } from "./physics/constants"
import { Cushion } from "./physics/cushion"
import { PocketGeometry } from "../view/pocketgeometry"
import { TableGeometry } from "../view/tablegeometry"
import type { Table } from "./table"

const EPSILON = 1e-7
type Circle = { x: number; y: number }
type Impact = {
  distance: number
  normal?: Vector2
  target?: Vector2
}

export interface DirectionGuide {
  center: Vector2
  contact?: Vector2
  cueDirection?: Vector2
  targetDirection?: Vector2
  target?: Vector2
  rebound?: Vector2
}

function circleEntry(
  start: Vector2,
  aim: Vector2,
  center: Circle,
  radius: number
) {
  const delta = new Vector2(center.x - start.x, center.y - start.y)
  const along = delta.dot(aim)
  if (along <= EPSILON) return Infinity
  const remaining = radius * radius - (delta.lengthSq() - along * along)
  if (remaining < 0) return Infinity
  return Math.max(0, along - Math.sqrt(remaining))
}

function railImpact(start: Vector2, aim: Vector2, long: boolean): Impact {
  const direction = long ? aim.y : aim.x
  if (Math.abs(direction) < EPSILON) return { distance: Infinity }
  const edge =
    (long ? TableGeometry.tableY : TableGeometry.tableX) * Math.sign(direction)
  const distance = Math.max(0, (edge - (long ? start.y : start.x)) / direction)
  const point = start
    .clone()
    .addScaledVector(aim, distance + EPSILON / Math.abs(direction))
  const pos = new Vector3(point.x, point.y, 0)
  const hasRail = long
    ? Cushion.willBounceLong(pos, TableGeometry.hasPockets)
    : Cushion.willBounceShort(pos, TableGeometry.hasPockets)
  if (!hasRail) return { distance: Infinity }
  return {
    distance,
    normal: long
      ? new Vector2(0, -Math.sign(direction))
      : new Vector2(-Math.sign(direction), 0),
  }
}

function firstImpact(table: Table, start: Vector2, aim: Vector2): Impact {
  let hit: Impact = { distance: Infinity }
  const consider = (candidate: Impact) => {
    if (candidate.distance < hit.distance) hit = candidate
  }

  consider(railImpact(start, aim, false))
  consider(railImpact(start, aim, true))
  for (const ball of table.balls) {
    if (ball === table.cueball || !ball.onTable()) continue
    const target = new Vector2(ball.pos.x, ball.pos.y)
    consider({ distance: circleEntry(start, aim, target, 2 * R), target })
  }
  if (TableGeometry.hasPockets) {
    for (const { pos, radius } of PocketGeometry.knuckles) {
      const distance = circleEntry(start, aim, pos, R + radius)
      if (distance >= hit.distance) continue
      const normal = start
        .clone()
        .addScaledVector(aim, distance)
        .sub(new Vector2(pos.x, pos.y))
        .normalize()
      consider({ distance, normal })
    }
    for (const { pos, radius } of PocketGeometry.pocketCenters) {
      consider({ distance: circleEntry(start, aim, pos, radius) })
    }
  }
  return hit
}

/** Planar geometry only: ideal equal-ball contact and mirror reflection. */
export function predictDirections(
  table: Table,
  angle: number
): DirectionGuide | undefined {
  const { cueball } = table
  if (!cueball.onTable()) return
  const start = new Vector2(cueball.pos.x, cueball.pos.y)
  const aim = new Vector2(Math.cos(angle), Math.sin(angle))
  const hit = firstImpact(table, start, aim)
  if (!Number.isFinite(hit.distance)) return
  const center = start.clone().addScaledVector(aim, hit.distance)
  if (hit.target) {
    const normal = hit.target.clone().sub(center).normalize()
    const tangent = aim.clone().addScaledVector(normal, -aim.dot(normal))
    return {
      center,
      contact: center.clone().addScaledVector(normal, R),
      target: hit.target,
      targetDirection: normal,
      cueDirection:
        tangent.lengthSq() > EPSILON ? tangent.normalize() : undefined,
    }
  }
  if (hit.normal) {
    return {
      center,
      contact: center.clone().addScaledVector(hit.normal, -R),
      rebound: aim
        .addScaledVector(hit.normal, -2 * aim.dot(hit.normal))
        .normalize(),
    }
  }
  return { center } // entering a pocket: no bounce
}
