import { GameEvent } from "./gameevent"
import { EventType } from "./eventtype"
import { Controller } from "../controller/controller"

export class HitEvent extends GameEvent {
  tablejson
  skipAnimation?: boolean

  constructor(
    tablejson,
    readonly shotId?: string
  ) {
    super()
    this.type = EventType.HIT
    this.tablejson = tablejson
  }

  applyToController(controller: Controller): Controller {
    return controller.handleHit(this)
  }

  static fromJson(json) {
    const event = new HitEvent(json.tablejson, json.shotId)
    if (json.skipAnimation === true) event.skipAnimation = true
    return event
  }
}
