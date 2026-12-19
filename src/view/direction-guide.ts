import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Vector2,
} from "three"
import type { Table } from "../model/table"
import { previewShot } from "../model/shot-preview"
import { R } from "../model/physics/constants"

const Z = 0.004

/** Only the initial portion of each simulated path is shown. */
export class DirectionGuideView {
  readonly group = new Group()
  private readonly incoming = this.line(0xffffff)
  private readonly cue = this.line(0x6be8ff)
  private readonly target = this.line(0xffd464)
  private key = ""
  private nextUpdate = 0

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
    this.key = ""
    this.nextUpdate = 0
  }

  update(table: Table, power: number, step: number): void {
    const { angle, offset, elevation } = table.cue.aim
    const { x, y } = table.cueball.pos
    const key = [x, y, angle, offset.x, offset.y, elevation, power].join(",")
    const now = performance.now()
    if (key === this.key || now < this.nextUpdate) return
    this.nextUpdate = now + 32
    this.key = key
    try {
      const { incoming, center, contact, cue, target } = previewShot(
        table,
        power,
        step
      )
      this.set(this.incoming, [
        ...this.path(incoming),
        ...(center ? this.ring(center, R, 24) : []),
        ...(contact ? this.ring(contact, R / 6, 8) : []),
      ])
      this.set(this.cue, this.path(cue))
      this.set(this.target, this.path(target))
      this.group.visible = true
    } catch (error) {
      this.group.visible = false
      console.warn("Shot preview unavailable", error)
    }
  }

  private path(points: Vector2[]) {
    const lines: number[] = []
    for (let i = 1; i < points.length; i++)
      lines.push(...this.segment(points[i - 1], points[i]))
    if (points.length > 2) {
      const end = points[points.length - 1]
      const dir = end
        .clone()
        .sub(points[points.length - 3])
        .normalize()
      const rear = end.clone().addScaledVector(dir, -R * 0.6)
      const side = new Vector2(-dir.y, dir.x).multiplyScalar(R * 0.32)
      lines.push(
        ...this.segment(end, rear.clone().add(side)),
        ...this.segment(end, rear.sub(side))
      )
    }
    return lines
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
