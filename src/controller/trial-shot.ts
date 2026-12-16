import type { Table } from "../model/table"

/** Takes the local table back exactly without touching score, turn or history. */
export class TrialFrame {
  private readonly tableState: ReturnType<Table["serialise"]>
  private readonly balls
  private readonly time: number
  private readonly cueball
  private readonly outcome
  private readonly shotStart
  readonly initialPositions: number[]

  constructor(private readonly table: Table) {
    this.tableState = table.serialise()
    this.initialPositions = table.shortSerialise()
    this.time = table.time
    this.cueball = table.cueball
    this.outcome = table.outcome
    this.shotStart = table.shotStartConditions
    this.balls = table.balls.map((ball) => ({
      state: ball.state,
      vel: ball.vel.clone(),
      rvel: ball.rvel.clone(),
      pocket: ball.pocket,
      quaternion: ball.ballmesh?.mesh.quaternion.clone(),
    }))
  }

  restore(): void {
    const table = this.table
    table.updateFromSerialised(this.tableState)
    table.time = this.time
    table.cueball = this.cueball
    table.outcome = this.outcome
    table.shotStartConditions = this.shotStart
    for (const [i, saved] of this.balls.entries()) {
      const ball = table.balls[i]
      ball.state = saved.state
      ball.vel.copy(saved.vel)
      ball.rvel.copy(saved.rvel)
      ball.pocket = saved.pocket
      if (saved.quaternion)
        ball.ballmesh?.mesh.quaternion.copy(saved.quaternion)
    }
    if (table.cue) table.cue.hittingAnimation = false
    table.updateBallMesh(0)
  }
}
