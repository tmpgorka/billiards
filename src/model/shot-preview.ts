import { Vector2 } from "three"
import { Ball, State } from "./ball"
import { Table } from "./table"
import { OutcomeType } from "./outcome"
import { cueStrike } from "./physics/physics"
import { R } from "./physics/constants"
import { predictDirections } from "./direction-guide"

function point(ball: Ball) {
  return new Vector2(ball.pos.x, ball.pos.y)
}

// Use a private physics-only table. Neither live ball IDs nor render objects
// may be touched while dragging the aim controls.
function previewTable(source: Table, power: number) {
  const balls = source.balls.map((b) => {
    const copy = new Ball(b.pos, undefined, b.label, undefined, b.id)
    copy.state = b.state
    return copy
  })
  const table = new Table(balls, true)
  table.cushionModel = source.cushionModel
  const cue = balls[source.balls.indexOf(source.cueball)]
  table.cueball = cue
  const { angle, offset, elevation } = source.cue.aim
  const strike = cueStrike(angle, power, offset, elevation)
  cue.state = State.Sliding
  cue.vel.copy(strike.vel)
  cue.rvel.copy(strike.rvel)
  return table
}

export interface ShotPreview {
  incoming: Vector2[]
  cue: Vector2[]
  target: Vector2[]
  center?: Vector2
  contact?: Vector2
}

function sample(path: Vector2[], ball: Ball, force = false) {
  const last = path[path.length - 1]
  const p = point(ball)
  const distance = last?.distanceTo(p) ?? Infinity
  if (distance > (force ? 1e-6 : R / 2)) path.push(p)
}

function samplePaths(
  preview: ShotPreview,
  cue: Ball,
  target?: Ball,
  force = false
) {
  if (cue.onTable())
    sample(preview.center ? preview.cue : preview.incoming, cue, force)
  if (target?.onTable()) sample(preview.target, target, force)
}

// Use the geometric contact only when the simulated cue actually reaches it.
// Elevated side spin can bend the approach away from that ray.
function firstContact(preview: ShotPreview, source: Table, previous: Vector2) {
  const ray = predictDirections(source, source.cue.aim.angle)
  const close = ray && ray.center.distanceTo(previous) < R / 2
  preview.center = close ? ray.center : previous
  preview.contact = close ? ray.contact : undefined
  preview.incoming.push(preview.center)
  preview.cue.push(preview.center)
}

function firstTarget(
  table: Table,
  source: Table,
  preview: ShotPreview,
  previous: Vector2
) {
  const hit = table.outcome.find(
    (event) => event.type === OutcomeType.Collision
  )
  if (!hit) return
  const target = hit.ballA === table.cueball ? hit.ballB : hit.ballA
  if (!target) return
  const original = source.balls[table.balls.indexOf(target)]
  preview.target.push(point(original))
  preview.contact ??= previous.clone().lerp(point(original), 0.5)
  return target
}

export function previewShot(
  source: Table,
  power: number,
  step: number
): ShotPreview {
  const table = previewTable(source, power)
  const cue = table.cueball
  const preview: ShotPreview = { incoming: [point(cue)], cue: [], target: [] }
  let target: Ball | undefined
  let end = 6 / step
  for (let i = 0; i < end; i++) {
    if (!cue.inMotion() && !target?.inMotion()) break
    const previous = point(cue)
    const count = table.outcome.length
    table.advance(step)
    if (!preview.center && table.outcome.length > count) {
      firstContact(preview, source, previous)
      end = i + 0.6 / step
    }
    if (!target && table.outcome.length > count)
      target = firstTarget(table, source, preview, previous)
    samplePaths(preview, cue, target)
  }
  samplePaths(preview, cue, target, true)
  return preview
}
