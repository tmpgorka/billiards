import { GameEvent } from "./gameevent"
import { EventType } from "./eventtype"
import { Controller } from "../controller/controller"

export class RejoinEvent extends GameEvent {
  clientResendFrom
  serverResendFrom

  constructor(
    clientResendFrom = "",
    serverResendFrom = "",
    readonly recoveryId?: string,
    readonly trialCount?: number,
    readonly profile?: true
  ) {
    super()
    this.type = EventType.REJOIN
    this.clientResendFrom = clientResendFrom
    this.serverResendFrom = serverResendFrom
  }

  applyToController(controller: Controller): Controller {
    return controller.handleRejoin(this)
  }

  static fromJson(json) {
    const event = new RejoinEvent(
      json.clientResendFrom,
      json.serverResendFrom,
      json.recoveryId,
      json.trialCount,
      json.profile === true ? true : undefined
    )
    return event
  }
}
