import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Vector2,
} from "three"
import type { Table } from "../model/table"
import { predictDirections } from "../model/direction-guide"
import { R } from "../model/physics/constants"

const Z = 0.004

/** Short arrows are symbols, not predictions of travel length. */
export class DirectionGuideView {
  readonly group = new Group()
  private readonly incoming = this.line(0xffffff)
  private readonly cue = this.line(0x6be8ff)
  private readonly target = this.line(0xffd464)
  private angle = NaN

  private line(color: number): LineSegments {
    const line = new LineSegments(
      new BufferGeometry(),
      new LineBasicMaterial({ color, depthTest: false })
    )
    line.renderOrder = 3
    this.group.add(line)
    return line
  }

  hide(): void {
    this.group.visible = false
    this.angle = NaN
  }

  update(table: Table): void {
    const angle = table.cue.aim.angle
    if (angle === this.angle) return
    this.angle = angle
    const guide = predictDirections(table, angle)
    this.group.visible = !!guide
    if (!guide) return
    const { center, contact, rebound, cueDirection, target, targetDirection } =
      guide
    const start = new Vector2(table.cueball.pos.x, table.cueball.pos.y)
    this.set(this.incoming, [
      ...this.segment(start, center),
      ...this.ring(center, R, 24),
      ...(contact ? this.ring(contact, R / 6, 8) : []),
    ])
    this.set(this.cue, this.arrow(center, rebound ?? cueDirection))
    this.set(this.target, target ? this.arrow(target, targetDirection) : [])
  }

  private segment(from: Vector2, to: Vector2): number[] {
    return [from.x, from.y, Z, to.x, to.y, Z]
  }

  private ring(center: Vector2, radius: number, sides: number): number[] {
    const points = Array.from({ length: sides }, (_, i) => {
      const a = (Math.PI * 2 * i) / sides
      return center
        .clone()
        .add(new Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(radius))
    })
    return points.flatMap((point, i) =>
      this.segment(point, points[(i + 1) % sides])
    )
  }

  private arrow(from: Vector2, dir?: Vector2): number[] {
    if (!dir) return []
    const tip = from.clone().addScaledVector(dir, R * 5)
    const rear = tip.clone().addScaledVector(dir, -R)
    const side = new Vector2(-dir.y, dir.x).multiplyScalar(R * 0.45)
    return [
      ...this.segment(from, tip),
      ...this.segment(tip, rear.clone().add(side)),
      ...this.segment(tip, rear.sub(side)),
    ]
  }

  private set(line: LineSegments, positions: number[]): void {
    line.geometry.dispose()
    line.geometry = new BufferGeometry()
    line.geometry.setAttribute(
      "position",
      new Float32BufferAttribute(positions, 3)
    )
    line.visible = positions.length > 0
  }
}
