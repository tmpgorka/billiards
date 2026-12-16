import { getButton, id } from "../utils/dom"
import { t } from "../utils/i18n"

export class TrialControls {
  private readonly panel = id("trialControls")
  private readonly status = id("trialStatus")
  private readonly start = getButton("trialStart")
  private readonly accept = getButton("trialAccept")
  private readonly discard = getButton("trialDiscard")

  ready(remaining: number, begin: () => void): void {
    this.clear()
    if (!this.panel || !this.status || !this.start) return
    this.panel.hidden = false
    this.status.textContent = t("Practice shots remaining: {count}", {
      count: remaining,
    })
    if (remaining) {
      this.start.hidden = false
      this.start.textContent = t("Practice shot")
      this.start.onclick = begin
    }
  }

  rolling(): void {
    this.clear()
    if (!this.panel || !this.status) return
    this.panel.hidden = false
    this.status.textContent = t("Practice shot in progress")
  }

  decide(accept: () => void, discard: () => void): void {
    if (!this.status || !this.accept || !this.discard) return
    this.status.textContent = t(
      "Practice shot finished. Use the result or restore the table."
    )
    this.accept.hidden = this.discard.hidden = false
    this.accept.textContent = t("Use this shot")
    this.discard.textContent = t("Restore table")
    this.accept.onclick = accept
    this.discard.onclick = discard
    this.discard.focus()
  }

  clear(): void {
    if (this.panel) this.panel.hidden = true
    for (const button of [this.start, this.accept, this.discard]) {
      if (!button) continue
      button.hidden = true
      button.onclick = null
    }
  }
}
