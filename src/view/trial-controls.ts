import { getButton, id } from "../utils/dom"
import { t } from "../utils/i18n"

export class TrialControls {
  private readonly panel = id("trialControls")
  private readonly status = id("trialStatus")
  private readonly start = getButton("trialStart")
  private readonly accept = getButton("trialAccept")
  private readonly discard = getButton("trialDiscard")

  private readonly toggle = getButton("toggleTrial")
  private collapsed = false
  private position?: { x: number; y: number }

  constructor() {
    const panel = this.panel
    const grip = id("trialGrip")
    if (!panel || !grip) return
    getButton("hideTrial")?.addEventListener("click", () =>
      this.setCollapsed(true)
    )
    this.toggle?.addEventListener("click", () => {
      const menu = id("menuDropdown") as HTMLDetailsElement | null
      if (menu) menu.open = false
      this.setCollapsed(!this.collapsed)
    })
    let dx = 0,
      dy = 0
    grip.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      const rect = panel.getBoundingClientRect()
      dx = e.clientX - rect.left
      dy = e.clientY - rect.top
      grip.setPointerCapture(e.pointerId)
      e.preventDefault()
    }
    grip.onpointermove = (e) => {
      if (!grip.hasPointerCapture(e.pointerId)) return
      this.position = { x: e.clientX - dx, y: e.clientY - dy }
      this.place()
    }
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => this.place())
      observer.observe(panel)
      observer.observe(document.documentElement)
      const chat = id("inputTextDiv")
      if (chat) observer.observe(chat)
    }
  }

  private place() {
    const panel = this.panel
    if (!panel || panel.hidden || !this.position) return
    const chat = id("inputTextDiv")
    const bottom = chat?.hasAttribute("open")
      ? chat.getBoundingClientRect().top
      : (id("panel")?.getBoundingClientRect().top ?? innerHeight)
    const x = Math.max(
      6,
      Math.min(this.position.x, innerWidth - panel.offsetWidth - 6)
    )
    const y = Math.max(
      6,
      Math.min(this.position.y, bottom - panel.offsetHeight - 6)
    )
    panel.style.left = x + "px"
    panel.style.top = y + "px"
    panel.style.bottom = "auto"
  }

  private setCollapsed(collapsed: boolean) {
    this.collapsed = collapsed
    if (this.panel) this.panel.hidden = collapsed
    if (this.toggle) {
      this.toggle.hidden = false
      this.toggle.setAttribute("aria-expanded", String(!collapsed))
      this.toggle.title = collapsed ? "顯示試打面板" : "隱藏試打面板"
    }
    id("menu")?.classList.toggle(
      "trial-pending",
      collapsed && this.accept?.hidden === false
    )
    this.place()
  }

  ready(remaining: number, begin: () => void): void {
    this.clear()
    if (!this.panel || !this.status || !this.start) return
    this.setCollapsed(this.collapsed)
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
    this.setCollapsed(this.collapsed)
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
    this.setCollapsed(this.collapsed)
  }

  clear(): void {
    id("menu")?.classList.remove("trial-pending")
    if (this.toggle) this.toggle.hidden = true
    if (this.panel) this.panel.hidden = true
    for (const button of [this.start, this.accept, this.discard]) {
      if (!button) continue
      button.hidden = true
      button.onclick = null
    }
  }
}
