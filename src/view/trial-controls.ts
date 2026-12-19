import { getButton, id } from "../utils/dom"
import { t } from "../utils/i18n"

export class TrialControls {
  private readonly panel = id("trialControls")
  private readonly status = id("trialStatus")
  private readonly guide = getButton("guideStart")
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
      const hit = id("cueHit")
      if (hit) observer.observe(hit)
    }
  }

  private place() {
    const panel = this.panel
    if (!panel || panel.hidden) return
    const position = this.position ?? { x: 10, y: innerHeight }
    const chat = id("inputTextDiv")
    let bottom = chat?.hasAttribute("open")
      ? chat.getBoundingClientRect().top
      : (id("panel")?.getBoundingClientRect().top ?? innerHeight)
    const x = Math.max(
      6,
      Math.min(position.x, innerWidth - panel.offsetWidth - 6)
    )
    const hit = id("cueHit")?.getBoundingClientRect()
    if (hit && hit.right > x && hit.left < x + panel.offsetWidth)
      bottom = Math.min(bottom, hit.top)
    const y = Math.max(6, Math.min(position.y, bottom - panel.offsetHeight - 6))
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
      this.toggle.title = collapsed ? "顯示輔助面板" : "隱藏輔助面板"
    }
    id("menu")?.classList.toggle(
      "trial-pending",
      collapsed && this.accept?.hidden === false
    )
    this.place()
  }

  private showGuide(count: number, active: boolean, enable: () => void) {
    if (!this.guide) return
    this.guide.hidden = false
    this.guide.disabled = active || count === 0
    this.guide.textContent = count === 0 ? "預測已用完" : "使用預測"
    if (active) this.guide.textContent = "本桿已啟用"
    this.guide.onclick = enable
  }

  ready(
    remaining: number | undefined,
    begin: () => void,
    guides: number | undefined,
    active: boolean,
    enable: () => void
  ): void {
    this.clear()
    if (!this.panel || !this.status || !this.start) return
    const labels: string[] = []
    if (guides !== undefined) labels.push(`預測剩 ${guides} 次`)
    if (remaining !== undefined)
      labels.push(t("Practice shots remaining: {count}", { count: remaining }))
    this.status.textContent = labels.join(" · ")
    if (this.toggle) {
      this.toggle.textContent = guides === undefined ? "試打" : "預測"
      if (labels.length === 2) this.toggle.textContent = "輔助"
    }
    if (guides !== undefined) this.showGuide(guides, active, enable)
    this.setCollapsed(this.collapsed)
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
    for (const button of [this.start, this.accept, this.discard, this.guide]) {
      if (!button) continue
      button.hidden = true
      button.onclick = null
    }
  }
}
