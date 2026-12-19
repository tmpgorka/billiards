import {
  completeTurn,
  readTurnHistory,
  type TurnHistory,
} from "../utils/turn-usage"
import { HitEvent } from "../events/hitevent"
import { TrialBudget } from "../utils/trial-budget"
import { TrialControls } from "../view/trial-controls"
import { RejoinEvent } from "../events/rejoinevent"
import { DirectionGuideView } from "../view/direction-guide"
import { t } from "../utils/i18n"
import { Input } from "../events/input"
import { GameEvent } from "../events/gameevent"
import { Session } from "../network/client/session"
import { StationaryEvent } from "../events/stationaryevent"
import { Table } from "../model/table"
import { View } from "../view/view"
import { Init } from "../controller/init"
import { AimInputs } from "../view/dom/aiminputs"
import { Cue } from "../view/cue"
import { CueHit } from "../view/cuehit"
import { CueBallSpin } from "../view/cueballspin"
import { PointerTap } from "../view/pointertap"
import { Keyboard } from "../events/keyboard"
import { Sound } from "../view/sound"
import { Chat } from "../view/chat"
import { ChatEvent } from "../events/chatevent"
import { Throttle } from "../events/throttle"
import { Sliders } from "../view/sliders"
import { Recorder } from "../events/recorder"
import { LinkFormatter } from "../view/link-formatter"
import { Rules } from "../controller/rules/rules"
import { RuleFactory } from "../controller/rules/rulefactory"
import { ThreeCushionConfig } from "../utils/threecushionconfig"
import { Menu } from "../view/menu"
import { Comment } from "../view/comment"
import { Hud } from "../view/hud"
import { NotificationEvent } from "../events/notificationevent"
import { LobbyIndicator } from "../view/lobbyindicator"
import { MessageRelay } from "../network/client/messagerelay"
import { ScoreReporter } from "../network/client/scorereporter"
import {
  Notification,
  NotificationData,
  NotificationActionHandlers,
} from "../view/notification"
import { ScoreEvent } from "../events/scoreevent"
import { ContainerConfig } from "./containerconfig"
import { Controller } from "../controller/controller"
import { ParticleSystem } from "../view/particle-system"
import { End } from "../controller/end"
import { Replay } from "../controller/replay"
import { Aim } from "../controller/aim"
import { PlaceBall } from "../controller/placeball"
import { PlayShot } from "../controller/playshot"
import { WatchAim } from "../controller/watchaim"
import { WatchShot } from "../controller/watchshot"
import { BallTray } from "../view/ball-tray"
import { ExportUtils } from "../utils/export-utils"
import { share, shorten } from "../utils/shorten"
import { RevealTracker } from "../utils/revealtracker"
import { Rack } from "../utils/rack"
import { TableGeometry } from "../view/tablegeometry"
import { EventType } from "../events/eventtype"
import { PlaceBallEvent } from "../events/placeballevent"
import { State } from "../model/ball"
import { Snooker } from "../controller/rules/snooker"
import type { Position, SettledMatch } from "../events/settledmatch"

type ActivePlayer = 0 | 1 | 2

function roomStorage() {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

/**
 * Model, View, Controller container.
 */
export class Container {
  table: Table
  particles: ParticleSystem
  view: View
  controller: Controller
  inputQueue: Input[] = []
  eventQueue: GameEvent[] = []
  keyboard?: Keyboard
  cueHit?: CueHit
  cueBallSpin?: CueBallSpin
  pointerTap?: PointerTap
  sound: Sound
  chat: Chat
  sliders: Sliders
  recorder: Recorder
  linkFormatter: LinkFormatter
  ballTray: BallTray
  id: string
  isSinglePlayer: boolean = true
  rules: Rules
  menu: Menu
  comment: Comment
  hud: Hud
  notification: Notification
  lobbyIndicator: LobbyIndicator
  replayMode: boolean = false
  fastForwardActive: boolean = false
  examMode: boolean = false
  freeAim: boolean = false
  readonly directionGuide?: DirectionGuideView
  readonly friendRoom: boolean
  private turnHistory: TurnHistory = {}
  readonly guideBudget?: TrialBudget
  readonly trialBudget?: TrialBudget
  readonly trialControls?: TrialControls
  readonly collaborationMode: boolean
  relay: MessageRelay | null = null
  scoreReporter: ScoreReporter | null = null
  frame: (timestamp: number) => void
  /** Multiplier applied to real elapsed time before it's converted to physics
   * steps in `advance()`. 1 everywhere except the shot-analysis view, which
   * sets this higher so shot playback feels snappier without changing the
   * fixed physics step (`this.step`) and therefore without affecting
   * simulation accuracy. */
  timeScale = 1

  private hudScores = {
    p1: 0,
    p2: 0,
  }
  private hudActivePlayer: ActivePlayer = 0
  private wasReplay: boolean = false
  private revealTracker: RevealTracker | null = null
  private saguStartAnnounced = false
  private recoveryInputBlocked = false
  private nextPlacement?: { pos?: Position }

  lastShotInit?: string
  lastShotData?: string

  last = performance.now()
  readonly step = 0.001953125 * 1

  broadcast: (event: GameEvent) => void = () => {}
  log: (text: string) => void

  constructor(config: ContainerConfig) {
    const {
      element,
      log,
      assets,
      ruletype,
      keyboard,
      id,
      relay = null,
      scoreReporter = null,
      replayMode = false,
      isSinglePlayer = true,
      portraitMode,
      freeAim = false,
      collaborationMode = false,
    } = config
    this.log = log
    this.replayMode = replayMode
    this.examMode = config.examMode ?? false
    this.isSinglePlayer = isSinglePlayer
    this.friendRoom = !!config.friendRoom
    this.freeAim = freeAim
    this.collaborationMode = collaborationMode
    this.rules = RuleFactory.create(ruletype, this)
    this.table = this.rules.table()
    this.view = new View(element, this.table, assets, portraitMode)
    // Presets are free in every solo mode; only a networked two-player game
    // gates them behind the collaboration flag.
    const isTwoPlayer =
      !this.isSinglePlayer &&
      !this.replayMode &&
      !Session.isBotMode() &&
      !Session.isSpectator()
    this.view.presetsEnabled = !isTwoPlayer || this.collaborationMode
    const limitedGuide =
      !this.freeAim && config.advancedAim && config.guideLimit !== undefined
    if (isTwoPlayer && (config.trialShots || limitedGuide)) {
      const { tableId, clientId } = Session.getInstance()
      const storage = roomStorage()
      this.guideBudget = limitedGuide
        ? new TrialBudget(
            tableId,
            clientId,
            storage,
            config.guideLimit,
            "aim-guide"
          )
        : undefined
      this.trialBudget = config.trialShots
        ? new TrialBudget(tableId, clientId, storage, config.trialLimit)
        : undefined
      this.trialControls = new TrialControls()
    }
    if (isTwoPlayer && !this.freeAim && config.advancedAim) {
      this.directionGuide = new DirectionGuideView()
      this.directionGuide.hide()
      this.view.scene.add(this.directionGuide.group)
    }
    if (this.rules.rulename === "reveal" && this.view.reveal) {
      this.revealTracker = new RevealTracker(
        this.view.reveal,
        Rack.revealRedsToPlay()
      )
    }
    this.table.cue.aimInputs = new AimInputs(this)
    if (keyboard) {
      this.keyboard = keyboard
      keyboard.mousetouchGuard = () =>
        this.cueHit?.active || this.cueBallSpin?.active || false
      keyboard.onKeyDown = (code) => {
        if (code === "KeyT") {
          this.view.cyclePreset()
        }
      }
    }
    this.sound = assets.sound
    this.chat = new Chat(this.sendChat)
    this.sliders = new Sliders()
    this.linkFormatter = new LinkFormatter(this)
    this.ballTray = new BallTray(this)
    this.recorder = new Recorder(this, this.linkFormatter)
    this.id = id ?? ""
    this.menu = new Menu(this)
    this.comment = new Comment(this)
    this.table.addToScene(this.view.scene)
    this.view.onLineDrawn = (line) => {
      this.sendEvent(new ChatEvent(this.id, "", line))
    }
    const tableSize = parseFloat(
      new URLSearchParams(globalThis.location?.search ?? "").get("tableSize") ||
        "10"
    )
    this.particles = new ParticleSystem({ tableSize, ruleType: ruletype })
    this.hud = new Hud()
    this.notification = new Notification()
    this.notification.shareHandler = () => this.shareReplayLink()
    this.relay = relay
    this.scoreReporter = scoreReporter
    this.lobbyIndicator = new LobbyIndicator(
      Session.getInstance().botMode,
      this.replayMode,
      this.rules,
      (msg) => this.chat.showMessage(msg),
      config.messagingUrl,
      config.friendRoom
    )
    if (this.freeAim) {
      // "freeaim=true": hide the aim helper (no shot preview line) and apply
      // the "7" aim camera preset; the A toggle is disabled so it stays off.
      Cue.helperEnabled = false
      this.table.cue.showHelper(false)
      this.table.cue.aimInputs?.showOverlap()
      this.view.camera.setAimPreset()
    }
    if (this.replayMode || Session.isSpectator()) {
      // Replay and spectate start chromeless; the L key (or menu button) can still toggle.
      document.body.classList.add("chromeless")
      Session.getInstance().lod = 4
    }
    this.updateController(new Init(this))
    //  this.updateController(new End(this))
  }

  init() {
    if (location.port !== "8081" && this.lobbyIndicator) {
      this.lobbyIndicator.init()
    }
  }

  sendChat = (msg) => {
    this.sendEvent(new ChatEvent(this.id, msg))
  }

  throttle = new Throttle(250, (event) => {
    this.broadcast(event)
  })

  sendEvent(event: GameEvent, initialPositions?: number[]) {
    if (this.isNetworkMatch()) {
      if (event instanceof PlaceBallEvent) {
        this.nextPlacement = { pos: event.useStartPos ? event.pos : undefined }
      } else if (
        event.type === EventType.STARTAIM ||
        event.type === EventType.HIT
      ) {
        this.nextPlacement = undefined
      }
    }
    this.recorder.record(event, undefined, initialPositions)
    this.throttle.send(event)
  }

  private myHudSlot(): 1 | 2 {
    return Session.getInstance().playerIndex === 1 ? 2 : 1
  }

  private opponentHudSlot(): 1 | 2 {
    return this.myHudSlot() === 1 ? 2 : 1
  }

  inferActivePlayer(controller: Controller = this.controller): ActivePlayer {
    if (
      controller instanceof Aim ||
      controller instanceof PlaceBall ||
      controller instanceof PlayShot
    ) {
      return this.myHudSlot()
    }
    if (controller instanceof WatchAim || controller instanceof WatchShot) {
      return this.opponentHudSlot()
    }
    return 0
  }

  setHudActivePlayer(active: ActivePlayer) {
    this.hudActivePlayer = active
    this.hud.setActivePlayer(active)
  }

  /** Shows MY cue (p1) while I'm aiming/placing/shooting and the opponent's
   * cue (p2) while I'm watching them — driven directly by the controller
   * type, with no playerIndex/HUD-slot indirection. p1 is always my cue and
   * p2 is always the opponent's. Non-turn controllers (Init/End) leave the
   * cue as-is. */
  private setActiveCue(controller: Controller) {
    const cue = this.table.cue
    if (!cue?.p1) return
    const mine =
      controller instanceof Aim ||
      controller instanceof PlaceBall ||
      controller instanceof PlayShot
    const theirs =
      controller instanceof WatchAim || controller instanceof WatchShot
    if (mine) {
      cue.p1.visible = true
      cue.p2.visible = false
    } else if (theirs) {
      cue.p1.visible = false
      cue.p2.visible = true
    }
  }

  updateScoreHud(
    p1: number,
    p2: number,
    b: number,
    active?: ActivePlayer,
    announce = true
  ) {
    const session = Session.getInstance()
    const previousBreak = session.currentBreak
    const previousMyScore =
      this.myHudSlot() === 1 ? this.hudScores.p1 : this.hudScores.p2
    session.updateScoresFromNetwork(p1, p2, b)
    if (announce) {
      this.announceScoreChange(previousBreak, previousMyScore)
    }
    this.updateReveal(session)
    const orderedScores = session.orderedScoresForHud()
    this.hudScores = orderedScores
    const orderedNames = session.orderedNamesForHud()

    const targets = this.applyHandicapTargets(session, orderedNames)
    this.applyEightballLabel(session, orderedNames)

    const hideScore = this.rules.hideScoreHud?.() ?? false
    const isSagu = this.rules.rulename === "sagu"
    const p1Star = isSagu && orderedScores.p1 === targets.p1 - 1
    const p2Star = isSagu && orderedScores.p2 === targets.p2 - 1

    this.hud.updateScores(
      orderedScores.p1,
      orderedScores.p2,
      orderedNames.p1Name,
      orderedNames.p2Name,
      hideScore ? 0 : b,
      hideScore,
      p1Star,
      p2Star
    )
    this.setHudActivePlayer(active ?? this.inferActivePlayer())
  }

  /**
   * Speaks sagu's running break and its raceTo-1 warning from the one score
   * funnel that both the shooter and the watching device use. The previous
   * values come from the HUD snapshot because the rules have already synced
   * this shot's score into the Session by the time the funnel runs.
   */
  private announceScoreChange(
    previousBreak: number,
    previousMyScore: number
  ): void {
    if (this.rules.rulename !== "sagu" || Session.isSpectator()) {
      return
    }
    const session = Session.getInstance()
    if (session.currentBreak > previousBreak && session.currentBreak > 0) {
      this.sound.speak([`${session.currentBreak}`])
    }
    // Replays speak the recorded break scores only; their start, race warning
    // and foul lines are not part of the footage.
    if (this.replayMode) {
      return
    }
    const target = session.getRaceTargetForPlayer(session.clientId)
    if (
      target > 1 &&
      previousMyScore !== target - 1 &&
      session.myScore() === target - 1
    ) {
      this.sound.speak(["three_cushion"])
    }
  }

  /**
   * Says the game-start line once per game, at the first Aim/WatchAim
   * transition on this device. That covers solo (which never receives a
   * BeginEvent) and both two-player clients. Scores must be 0-0, so a resumed
   * game with points does not announce; a refresh at 0-0 may say it again.
   */
  private announceSaguStart(controller: Controller): void {
    const session = Session.getInstance()
    if (
      this.saguStartAnnounced ||
      this.rules.rulename !== "sagu" ||
      this.replayMode ||
      Session.isSpectator() ||
      session.myScore() !== 0 ||
      session.opponentScore() !== 0 ||
      !(controller instanceof Aim || controller instanceof WatchAim)
    ) {
      return
    }
    this.saguStartAnnounced = true
    this.sound.speak(["start"])
  }

  /**
   * Re-initialise the RevealTracker total from a short-serialised init array.
   * In replay the init state may represent a mid-game snapshot where some balls
   * have already been potted, so the total must reflect the number of pottable
   * balls actually present rather than the full rack size.
   *
   * Ball 0 is always the cue ball and is excluded. Balls whose stored position
   * is outside the table play area (|x| > tableX or |y| > tableY) are already
   * in a pocket and are also excluded.
   */
  updateRevealTotal(init: number[]): void {
    if (!this.revealTracker) {
      return
    }
    const { tableX, tableY } = TableGeometry
    // init is [x0,y0, x1,y1, ...]; skip index 0 (cue ball = pair 0)
    let count = 0
    for (let i = 1; i < init.length / 2; i++) {
      const x = init[i * 2]
      const y = init[i * 2 + 1]
      if (Math.abs(x) <= tableX && Math.abs(y) <= tableY) {
        count++
      }
    }
    if (count > 0) {
      this.revealTracker.resetTotal(count)
    }
  }

  /**
   * Advances the ?image= cloth reveal for eightball from the score funnel, so
   * live play, replay and resume stay consistent without the rules reaching
   * into the view: the cloth fills per ball up to the 8-ball (score / 8). The
   * solo reveal ruletype is driven instead by RevealTracker from the live
   * outcome stream (see advance). `reveal` is null without ?image=, ignores
   * regressions, and replays levels requested before the image loads.
   */
  private updateReveal(session: Session): void {
    if (this.rules.rulename !== "eightball") {
      return
    }
    this.view.reveal?.reveal(session.myScore() / 8)
  }

  private applyHandicapTargets(
    session: Session,
    orderedNames: { p1Name?: string; p2Name?: string }
  ): { p1: number; p2: number } {
    const isHandicapRule =
      this.rules.rulename === "sagu" ||
      this.rules.rulename === "threecushion" ||
      this.rules.rulename === "libre"
    const hasHandicaps =
      isHandicapRule && Object.keys(session.getHandicaps()).length > 0
    if (!hasHandicaps) {
      return { p1: ThreeCushionConfig.raceTo, p2: ThreeCushionConfig.raceTo }
    }
    const opponentClientId = session.opponentClientId ?? "opponent"
    const p1ClientId =
      session.playerIndex === 0 ? session.clientId : opponentClientId
    const p2ClientId =
      session.playerIndex === 0 ? opponentClientId : session.clientId
    const p1 = session.getRaceTargetForPlayer(p1ClientId)
    const p2 = session.getRaceTargetForPlayer(p2ClientId)
    if (orderedNames.p1Name) {
      orderedNames.p1Name = `${orderedNames.p1Name}(${p1})`
    }
    if (orderedNames.p2Name) {
      orderedNames.p2Name = `${orderedNames.p2Name}(${p2})`
    }
    return { p1, p2 }
  }

  private applyEightballLabel(
    session: Session,
    orderedNames: { p1Name?: string; p2Name?: string }
  ): void {
    if (this.rules.rulename !== "eightball" || session.p1type === 0) {
      return
    }
    const firstGroup =
      session.playerIndex === 0 ? session.p1type : 3 - session.p1type
    for (const [slot, group] of [
      ["p1Name", firstGroup],
      ["p2Name", 3 - firstGroup],
    ] as const) {
      const name = orderedNames[slot]
      if (name)
        orderedNames[slot] =
          `${name} (${t(group === 1 ? "solids" : "stripes")})`
    }
  }

  isNetworkMatch(): boolean {
    const session = Session.getInstance()
    return (
      !this.isSinglePlayer &&
      !this.replayMode &&
      !session.botMode &&
      !session.spectator
    )
  }

  spendTrial(): boolean {
    if (this.recoveryInputBlocked || !(this.controller instanceof Aim))
      return false
    const count = this.trialBudget?.spend()
    if (count === undefined) return false
    // Metadata only: do not publish a trial's HIT, scores, or ball positions.
    this.broadcast(new RejoinEvent("", "", undefined, count))
    return true
  }

  private useGuide() {
    const aim = this.controller
    if (this.recoveryInputBlocked || !(aim instanceof Aim) || aim.guideActive)
      return
    const count = this.guideBudget?.spend()
    if (count === undefined) return
    aim.guideActive = true
    this.table.cue.showHelper(false)
    this.lastEventTime = performance.now()
    this.refreshTrialControls()
    const event = new RejoinEvent()
    event.guideCount = count
    this.broadcast(event)
  }

  refreshTrialControls(): void {
    if (!this.trialControls) return
    if (this.recoveryInputBlocked) {
      this.trialControls.clear()
    } else if (this.controller instanceof Aim) {
      this.trialControls.ready(
        this.trialBudget?.remaining,
        () => this.inputQueue.push(new Input(0, "TrialShot")),
        this.guideBudget?.remaining,
        this.controller.guideActive,
        () => this.useGuide()
      )
    } else if (!(
      this.controller instanceof PlayShot && this.controller.isTrial
    )) {
      this.trialControls.clear()
    }
  }

  setRecoveryInputBlocked(blocked: boolean): void {
    this.recoveryInputBlocked = blocked
    if (
      blocked &&
      this.controller instanceof PlayShot &&
      this.controller.isTrial
    ) {
      this.updateController(this.controller.discardTrial())
      this.eventQueue = this.eventQueue.filter(
        (e) => e.type !== EventType.STATIONARY
      )
    }
    this.refreshTrialControls()
    this.inputQueue.length = 0
    this.table.cue.aimInputs?.setDisabled(
      blocked ||
        !(
          this.controller instanceof Aim || this.controller instanceof PlaceBall
        )
    )
  }

  restoreTurnHistory(history?: TurnHistory) {
    if (!history || !this.friendRoom) return
    this.turnHistory = readTurnHistory(history)
    const mine = this.turnHistory[this.myHudSlot()]?.total
    if (mine) {
      this.trialBudget?.merge(mine.trials)
      this.guideBudget?.merge(mine.guides)
    }
    this.hud.showOpponentUsage(this.turnHistory[this.opponentHudSlot()]?.last)
  }

  private turnSummary(active: ActivePlayer, shotId?: string) {
    if (!this.friendRoom || !(this.guideBudget || this.trialBudget))
      return undefined
    const player = this.myHudSlot()
    if (shotId && active !== player) {
      this.turnHistory = completeTurn(this.turnHistory, player, {
        trials: this.trialBudget?.spent ?? 0,
        guides: this.guideBudget?.spent ?? 0,
      })
    }
    return this.turnHistory
  }

  sendScoreUpdate(
    p1: number,
    p2: number,
    b: number,
    active?: ActivePlayer,
    nextControllerName?: string,
    shotId?: string
  ) {
    const activePlayer = active ?? this.inferActivePlayer()
    const settled =
      nextControllerName && this.isNetworkMatch()
        ? this.settledMatch(nextControllerName, activePlayer, shotId)
        : undefined
    const changed =
      this.hudScores.p1 !== p1 ||
      this.hudScores.p2 !== p2 ||
      Session.getInstance().currentBreak !== b ||
      this.hudActivePlayer !== activePlayer
    this.updateScoreHud(p1, p2, b, activePlayer)
    // The board and turn can change without any change to the score digits.
    if (changed || settled) {
      this.sendEvent(
        new ScoreEvent(p1, p2, b, activePlayer, undefined, settled)
      )
    }
  }

  private settledMatch(
    nextController: string,
    active: ActivePlayer,
    shotId?: string
  ): SettledMatch {
    const session = Session.getInstance()
    const placement = this.nextPlacement
    this.nextPlacement = undefined
    return {
      shotId,
      turnHistory: this.turnSummary(active, shotId),
      table: this.table.serialise(),
      pocketed: this.table.balls
        .filter((ball) => ball.state === State.InPocket)
        .map((ball) => ball.id),
      p1type:
        session.playerIndex === 1 && session.p1type
          ? 3 - session.p1type
          : session.p1type,
      placeBall: nextController === "PlaceBall" || placement ? true : undefined,
      placement: placement?.pos,
      snooker:
        this.rules instanceof Snooker && nextController === "Aim"
          ? {
              targetIsRed: this.rules.targetIsRed,
              previousPotRed: this.rules.previousPotRed,
            }
          : undefined,
    }
  }

  notify(data: NotificationData | string, duration?: number) {
    this.announceNotification(data)
    this.notification.show(data, duration)
    this.sendEvent(new NotificationEvent(data, duration))
  }

  /** Plays the sagu foul line for a Foul banner shown on this device. */
  announceNotification(data: NotificationData | string): void {
    if (
      this.rules.rulename !== "sagu" ||
      this.replayMode ||
      Session.isSpectator() ||
      typeof data === "string" ||
      data.type !== "Foul"
    ) {
      return
    }
    this.sound.speak(["foul"])
  }

  notifyLocal(
    data: NotificationData | string,
    duration?: number,
    actionHandlers?: NotificationActionHandlers
  ) {
    this.notification.show(data, duration, actionHandlers)
  }

  /**
   * Backs the share button on end-of-game and replay banners. Shares the link
   * the banner is about: the replay already loaded in replay mode, otherwise a
   * replay of the whole game recorded so far. Shortened when the shortening
   * service answers, and surfaced in chat (mobile browsers hand off to the OS
   * share sheet) exactly like the Replay menu button. The posted link is the
   * one message that has to stay clickable while the banner is up, so the chat
   * is marked `is-link` (see chat.css) to lift it over the notification
   * overlay, which spans the top of the chat column while a banner is shown.
   */
  shareReplayLink() {
    const url = this.replayMode
      ? globalThis.location.href
      : this.linkFormatter.getReplayUri(this.recorder.wholeGame())
    shorten(url, (shortUrl) => {
      this.chat.showMessage(share(shortUrl))
      this.chat.chatoutput?.parentElement?.classList.add("is-link")
    })
  }

  advance(elapsed) {
    this.frame?.(elapsed)

    const steps = Math.floor((elapsed * this.timeScale) / this.step)
    const computedElapsed = steps * this.step
    const stateBefore = this.table.allStationary()
    for (let i = 0; i < steps; i++) {
      this.table.advance(this.step)
    }
    this.table.updateBallMesh(computedElapsed)
    this.view.update(computedElapsed, this.table.cue.aim)
    this.table.cue.update(computedElapsed)
    if (
      this.controller instanceof Aim &&
      this.controller.guideActive &&
      !this.recoveryInputBlocked
    ) {
      this.directionGuide?.update(
        this.table,
        this.controller.shotPower(),
        this.step
      )
    } else {
      this.directionGuide?.hide()
    }
    this.particles.update(computedElapsed)
    if (!stateBefore && this.table.allStationary()) {
      if (this.controller instanceof WatchShot) {
        const button = document.getElementById("skipOpponentShot")
        if (button) button.textContent = "立即結算本桿"
      }
      if (this.controller instanceof PlayShot) this.hideSkipButton()
      this.eventQueue.push(new StationaryEvent())
      this.table.cue.hittingAnimation = false
    }
    this.sound.processOutcomes(this.table.outcome)
    this.revealTracker?.update(
      Session.getInstance().myScore(),
      this.table.outcome,
      this.table.cueball
    )
  }

  processEvents() {
    if (this.keyboard) {
      const inputs = this.keyboard.getEvents()
      inputs.forEach((i) => this.inputQueue.push(i))
    }

    if (this.recoveryInputBlocked) this.inputQueue.length = 0

    while (this.inputQueue.length > 0) {
      this.lastEventTime = this.last
      const input = this.inputQueue.shift()
      input && this.updateController(this.controller.handleInput(input))
    }

    // only process events when stationary
    if (this.table.allStationary()) {
      const event = this.eventQueue.shift()
      if (event) {
        this.lastEventTime = performance.now()
        this.recorder.record(event)
        this.updateController(event.applyToController(this.controller))
      }
    }
  }

  lastEventTime = performance.now()

  animate(timestamp): void {
    let elapsed = (timestamp - this.last) / 1000
    if (this.fastForwardActive) {
      elapsed *= 8
    }
    this.advance(elapsed)
    this.last = timestamp
    this.processEvents()
    const needsRender =
      timestamp < this.lastEventTime + 60000 ||
      !this.table.allStationary() ||
      this.view.sizeChanged()
    if (needsRender) {
      this.view.render()
    }
    requestAnimationFrame((t) => {
      this.animate(t)
    })
  }

  updateLastShot() {
    const snapshot = ExportUtils.captureSnapshot(this.table)
    this.lastShotInit = snapshot.init
    this.lastShotData = snapshot.shot
  }

  private hideSkipButton() {
    const button = document.getElementById("skipOpponentShot")
    if (button) {
      button.hidden = true
      button.onclick = null
    }
  }

  // Run directly from the socket callback: a background tab may have no
  // animation frames. Only the shooter may settle and publish the result.
  finishRequestedShot(shotId: string) {
    if (!shotId || this.recoveryInputBlocked || !this.isNetworkMatch()) return
    const shot = this.controller
    // HIT may be waiting for the next frame when the skip packet arrives.
    for (const event of this.eventQueue) {
      if (event instanceof HitEvent && event.shotId === shotId)
        event.skipAnimation = true
    }
    if (shot instanceof WatchShot && shot.hitEvent?.shotId === shotId) {
      this.finishWatchedShot()
      return
    }
    if (shot instanceof PlayShot && !shot.isTrial && shot.shotId === shotId)
      this.settleLocalShot(shot)
  }

  private settleLocalShot(shot: PlayShot) {
    if (this.table.allStationary()) {
      // The last frame may have queued settlement just before the tab slept.
      const pending = this.eventQueue.findIndex(
        (e) => e instanceof StationaryEvent
      )
      if (pending < 0) return
      this.eventQueue.splice(pending, 1)
    } else if (!this.finishMotion()) return
    this.hideSkipButton()
    this.updateController(shot.handleStationary(new StationaryEvent()))
  }

  private finishMotion(): boolean {
    if (this.table.allStationary()) return false
    for (let i = 0; i < 30 / this.step && !this.table.allStationary(); i++) {
      this.table.advance(this.step)
    }
    this.sound.lastOutcomeTime = this.table.time
    this.table.updateBallMesh(0)
    if (!this.table.allStationary()) return false
    this.table.cue.hittingAnimation = false
    return true
  }

  private updateSkipButton(controller: Controller) {
    this.hideSkipButton()
    if (
      !(controller instanceof WatchShot || controller instanceof PlayShot) ||
      !this.isNetworkMatch()
    )
      return
    if (controller instanceof WatchShot && controller.hitEvent?.skipAnimation) {
      this.finishWatchedShot()
      return
    }
    const button = document.getElementById("skipOpponentShot")
    if (!button) return
    const trial = controller instanceof PlayShot && controller.isTrial
    button.classList.toggle("trial-skip", trial)
    button.textContent = trial ? "跳過試打動畫" : "雙方跳過動畫"
    button.title = trial
      ? "直接查看試打結果，尚未採用"
      : "雙方一起跳過本桿動畫，依結果決定誰出桿"
    button.hidden = false
    button.onclick = () => {
      if (this.controller !== controller || this.recoveryInputBlocked) return
      this.skipCurrentShot(controller)
    }
  }

  private skipCurrentShot(shot: WatchShot | PlayShot) {
    const shotId =
      shot instanceof WatchShot ? shot.hitEvent?.shotId : shot.shotId
    if (shotId && !(shot instanceof PlayShot && shot.isTrial)) {
      const request = new RejoinEvent()
      request.skipShotId = shotId
      this.broadcast(request)
    }
    if (shot instanceof WatchShot) this.finishWatchedShot()
    else {
      shot.markTrialSkipped()
      this.settleLocalShot(shot)
    }
  }

  private finishWatchedShot() {
    if (this.finishMotion()) this.eventQueue.push(new StationaryEvent())
    if (this.table.allStationary()) this.hideSkipButton()
  }

  updateController(controller: Controller) {
    this.wasReplay = this.wasReplay || controller instanceof Replay
    if (controller !== this.controller) {
      // a     const playerName = Session.getInstance().playername
      // b     this.log(`${playerName}: Transition to ${controller.name}`)
      this.controller = controller
      this.updateSkipButton(controller)
      this.announceSaguStart(controller)
      this.setActiveCue(controller)
      const active = this.inferActivePlayer(controller)
      if (
        active !== 0 ||
        controller instanceof Init ||
        controller instanceof End
      ) {
        this.setHudActivePlayer(active)
      }
      this.menu?.setShareVisible(
        controller instanceof Replay ||
          (this.wasReplay && controller instanceof End)
      )
      this.menu?.setDiagramVisible(
        controller instanceof Replay ||
          (this.wasReplay && controller instanceof End)
      )
      this.menu?.setAnalysisVisible(
        (controller instanceof Replay ||
          (this.wasReplay && controller instanceof End)) &&
          this.rules.rulename === "threecushion"
      )
      const canFastForward =
        controller instanceof Replay || Session.isSpectator()
      this.menu?.setFfwdVisible(canFastForward)
      if (!canFastForward) {
        this.fastForwardActive = false
      }
      const isTwoPlayer =
        !this.isSinglePlayer &&
        !this.replayMode &&
        !Session.isBotMode() &&
        !Session.isSpectator()
      const showConcede = !this.replayMode && !Session.isSpectator()
      this.menu?.setConcedeVisible(showConcede)
      this.comment?.setVisible(isTwoPlayer)

      this.controller.onFirst()
      this.refreshTrialControls()
      this.updateCueHit(controller)
      this.updatePointerTap(controller)
    }
  }

  /** CueHit and CueBallSpin are armed only while Aim is the active controller:
   * enable them on entry and disable them on every other transition. Disabling
   * defers teardown until the pointer is released if a press is still in flight,
   * so trailing drags stay suppressed. */
  private updateCueHit(controller: Controller) {
    if (controller instanceof Aim) {
      if (!this.cueHit) {
        this.cueHit = new CueHit(this)
      }
      this.cueHit.enable()
      if (!this.cueBallSpin) {
        this.cueBallSpin = new CueBallSpin(this)
        this.cueHit.spin = this.cueBallSpin
      }
      this.cueBallSpin.enable()
    } else {
      this.cueHit?.disable()
      this.cueBallSpin?.disable()
    }
  }

  /** PointerTap (trackpad click-to-aim) follows the same arming pattern as
   * CueHit: enabled only while Aim or PlaceBall is the active controller
   * (hover deltas drive aim rotation / ball placement respectively). */
  private updatePointerTap(controller: Controller) {
    if (controller instanceof Aim || controller instanceof PlaceBall) {
      if (!this.pointerTap) {
        this.pointerTap = new PointerTap(this)
      }
      this.pointerTap.enable()
    } else {
      this.pointerTap?.disable()
    }
  }
}
