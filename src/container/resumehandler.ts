import { Vector3 } from "three"
import { Aim } from "../controller/aim"
import { End } from "../controller/end"
import { PlaceBall } from "../controller/placeball"
import { PlayShot } from "../controller/playshot"
import { WatchAim } from "../controller/watchaim"
import { WatchShot } from "../controller/watchshot"
import { Snooker } from "../controller/rules/snooker"
import { HitEvent } from "../events/hitevent"
import { EventType } from "../events/eventtype"
import { RejoinEvent } from "../events/rejoinevent"
import { ScoreEvent } from "../events/scoreevent"
import { StationaryEvent } from "../events/stationaryevent"
import type { GameEvent } from "../events/gameevent"
import { State } from "../model/ball"
import { Session } from "../network/client/session"
import { ResumeEntry, ResumeStore } from "../utils/resumestore"
import type { SettledMatch } from "../events/settledmatch"
import type { Container } from "./container"

export interface ResumeHost {
  tableId: string
  first: boolean
  container: Container
}

type Buffered = { event: GameEvent; msgId?: string }

/**
 * The echo of our own REJOIN marker separates replay from live traffic. It
 * goes through the same ordered table subscription, including reconnects that
 * use an Nchan cursor and therefore never re-deliver an old stored msgId.
 */
export class ResumeHandler {
  private marker?: string
  private history: Buffered[] = []
  private awaitingSettlement = false
  private awaitingShotId?: string
  private restored = false
  private complete?: () => void
  private ready: Promise<void> = Promise.resolve()

  constructor(private readonly host: ResumeHost) {}

  begin(): RejoinEvent {
    // If the socket was replaced before the preceding marker was echoed, the
    // new marker completes the same wait rather than stranding the handshake.
    if (!this.marker)
      this.ready = new Promise((resolve) => {
        this.complete = resolve
      })
    this.marker = `${Date.now()}-${Math.random().toString(36).slice(2)}`
    this.host.container.setRecoveryInputBlocked(true)
    return new RejoinEvent("", "", this.marker)
  }

  whenReady(): Promise<void> {
    return this.ready
  }

  isResumed(): boolean {
    return this.restored
  }

  /** Returns the events that should continue through the normal live queue. */
  receive(event: GameEvent, msgId?: string): GameEvent[] {
    const session = Session.getInstance()
    if (event instanceof RejoinEvent && event.recoveryId) {
      if (
        this.marker !== event.recoveryId ||
        event.clientId !== session.clientId
      )
        return []
      const live = this.finish()
      this.complete?.()
      this.complete = undefined
      return live
    }

    if (this.marker) {
      this.history.push({ event, msgId })
      return []
    }

    if (event instanceof ScoreEvent && this.valid(event)) {
      this.remember(event, msgId)
      if (
        this.awaitingSettlement &&
        (!this.awaitingShotId || this.awaitingShotId === event.settled?.shotId)
      ) {
        this.waitForShot()
        this.restore(event)
        this.host.container.setRecoveryInputBlocked(false)
        return []
      }
    }

    if (this.awaitingSettlement && event.type !== EventType.CONCEDE) return []
    return event.clientId === session.clientId ? [] : [event]
  }

  private finish(): GameEvent[] {
    this.marker = undefined
    const cached = ResumeStore.load(this.host.tableId)
    const history = this.historyAfter(cached?.msgId)
    const { latest, lastSnapshot, pending, msgId } = this.selectFrame(
      history,
      cached
    )
    const session = Session.getInstance()

    if (!latest) {
      this.waitForShot()
      this.host.container.setRecoveryInputBlocked(false)
      // Fresh tables and older peers still use the original BEGIN/WATCH flow.
      return history
        .map(({ event }) => event)
        .filter((event) => event.clientId !== session.clientId)
    }

    if (lastSnapshot >= 0) this.remember(latest, msgId)
    this.restoreAndCatchUp(latest, pending, lastSnapshot >= 0)
    this.host.container.setRecoveryInputBlocked(this.awaitingSettlement)

    // A concession after the last snapshot supersedes it.
    return history
      .slice(lastSnapshot + 1)
      .map(({ event }) => event)
      .filter(
        (event) =>
          event.type === EventType.CONCEDE &&
          event.clientId !== session.clientId
      )
  }

  private historyAfter(msgId?: string): Buffered[] {
    const history = this.history
    this.history = []
    // A refresh may receive the full buffer. A socket reconnect can receive
    // only a gap beginning strictly *after* the cache's message id.
    const index = msgId ? history.findIndex((item) => item.msgId === msgId) : -1
    return history.slice(index + 1)
  }

  private selectFrame(history: Buffered[], cached?: ResumeEntry) {
    let latest = this.cachedFrame(cached)
    let lastSnapshot = -1
    let msgId: string | undefined
    let pending: HitEvent | undefined
    history.forEach(({ event, msgId: eventId }, index) => {
      if (event instanceof HitEvent) pending = event
      if (!(event instanceof ScoreEvent) || !this.valid(event)) return
      latest = event
      lastSnapshot = index
      msgId = eventId
      // The next player's HIT can be published before the previous SCORE.
      if (
        pending &&
        (!pending.shotId || pending.shotId === event.settled?.shotId)
      )
        pending = undefined
    })
    if (pending?.shotId && pending.shotId === latest?.settled?.shotId)
      pending = undefined
    return { latest, lastSnapshot, pending, msgId }
  }

  private cachedFrame(cached?: ResumeEntry): ScoreEvent | undefined {
    if (!cached?.settled) return undefined
    const { p1, p2, b, active } = cached.score
    const event = new ScoreEvent(
      p1,
      p2,
      b,
      active as 0 | 1 | 2,
      undefined,
      cached.settled
    )
    return this.valid(event) ? event : undefined
  }

  private restoreAndCatchUp(
    latest: ScoreEvent,
    missing: HitEvent | undefined,
    hasNewSnapshot: boolean
  ): void {
    const controller = this.host.container.controller
    const clientId = Session.getInstance().clientId
    const mine = latest.active === (this.host.first ? 1 : 2)
    if (
      controller instanceof PlayShot &&
      (!missing || missing.clientId === clientId)
    )
      return
    // The cursor might exclude a HIT already being animated when the socket dropped.
    const pending =
      missing ??
      (!hasNewSnapshot && controller instanceof WatchShot
        ? controller.hitEvent
        : undefined)
    this.restore(latest)
    if (mine && pending?.clientId === clientId) {
      this.finishOwnShot(pending, latest)
    } else if (pending && !mine && latest.active !== 0) {
      this.waitForShot(pending)
    } else if (hasNewSnapshot || latest.active === 0) {
      this.waitForShot()
    }
  }

  private waitForShot(hit?: HitEvent): void {
    this.awaitingSettlement = !!hit
    this.awaitingShotId = hit?.shotId
  }

  private valid(event: ScoreEvent): boolean {
    const snapshot = event.settled
    const balls = snapshot?.table?.balls
    const localBalls = this.host.container.table.balls
    return (
      !!snapshot &&
      Array.isArray(snapshot.pocketed) &&
      [event.p1, event.p2, event.b].every(Number.isFinite) &&
      [0, 1, 2].includes(event.active) &&
      Array.isArray(balls) &&
      balls.length === localBalls.length &&
      new Set(balls.map((ball) => ball?.id)).size === localBalls.length &&
      balls.every(
        (ball) =>
          ball?.pos &&
          localBalls[ball.id] &&
          [ball.pos.x, ball.pos.y, ball.pos.z].every(Number.isFinite)
      )
    )
  }

  private remember(event: ScoreEvent, msgId?: string): void {
    const settled = event.settled!
    const name = this.controllerName(event)
    ResumeStore.save({
      tableId: this.host.tableId,
      controller: name,
      tablejson: settled.table,
      score: { p1: event.p1, p2: event.p2, b: event.b, active: event.active },
      p1type: settled.p1type,
      settled,
      msgId,
    })
  }

  private controllerName(event: ScoreEvent): string {
    if (event.active === 0) return "End"
    if (event.active !== (this.host.first ? 1 : 2)) return "WatchAim"
    return event.settled?.placeBall ? "PlaceBall" : "Aim"
  }

  private restore(event: ScoreEvent): void {
    const { container, first } = this.host
    const snapshot = event.settled!
    const session = Session.getInstance()
    session.playerIndex = first ? 0 : 1
    container.restoreTurnHistory(snapshot.turnHistory)
    session.p1type =
      !first && snapshot.p1type ? 3 - snapshot.p1type : snapshot.p1type
    if (!first) container.rules.secondToPlay()
    if (!this.restored && !session.vsNotificationShown)
      container.notification.clear()
    this.restoreTable(snapshot)
    if (event.active === (first ? 1 : 2)) {
      container.rules.startTurn()
      container.rules.currentBreak = event.b
      if (container.rules instanceof Snooker && snapshot.snooker) {
        Object.assign(container.rules, snapshot.snooker)
      }
    }
    container.updateScoreHud(event.p1, event.p2, event.b, event.active, false)
    this.restoreController(event, snapshot)
    this.restored = true
  }

  private restoreTable(snapshot: SettledMatch): void {
    const { container } = this.host
    // Unplayed input/animation from the previous connection is superseded.
    container.eventQueue.length = 0
    container.inputQueue.length = 0
    container.table.updateFromSerialised(snapshot.table)
    const pocketed = new Set(snapshot.pocketed)
    for (const ball of container.table.balls) {
      ball.setStationary()
      if (pocketed.has(ball.id)) ball.state = State.InPocket
    }
    container.table.outcome = []
    container.table.cue.hittingAnimation = false
    container.table.updateBallMesh(0)
  }

  private restoreController(event: ScoreEvent, snapshot: SettledMatch): void {
    const { container } = this.host
    switch (this.controllerName(event)) {
      case "End":
        if (!(container.controller instanceof End))
          container.updateController(new End(container))
        break
      case "WatchAim":
        container.updateController(new WatchAim(container))
        break
      case "PlaceBall": {
        const { placement } = snapshot
        const pos = placement
          ? new Vector3(placement.x, placement.y, placement.z)
          : undefined
        container.table.cueball = container.rules.cueball
        container.updateController(new PlaceBall(container, pos))
        break
      }
      default:
        container.updateController(new Aim(container))
    }
  }

  private finishOwnShot(hit: HitEvent, settled: ScoreEvent): void {
    const { container } = this.host
    // A refresh can interrupt our own published shot before SCORE. Finish only
    // that one shot with the same fixed physics step, without a rendered replay.
    try {
      container.table.updateFromSerialised(hit.tablejson)
      container.recorder.record(hit)
      const shot = new PlayShot(container, hit.shotId)
      for (
        let i = 0;
        !container.table.allStationary() && i < 30 / container.step;
        i++
      ) {
        container.table.advance(container.step)
      }
      if (!container.table.allStationary())
        throw new Error("recovery shot did not settle")
      container.table.cue.hittingAnimation = false
      container.table.updateBallMesh(0)
      container.updateController(shot.handleStationary(new StationaryEvent()))
      this.waitForShot()
    } catch (error) {
      console.warn("Could not settle an interrupted local shot", error)
      this.restore(settled)
      this.waitForShot(hit)
    }
  }
}
