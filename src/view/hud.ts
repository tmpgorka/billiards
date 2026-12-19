import { usageLabel, type Usage } from "../utils/turn-usage"
import { t } from "../utils/i18n"
import { id } from "../utils/dom"

export class Hud {
  p1Element: HTMLElement | null
  p2Element: HTMLElement | null
  middleElement: HTMLElement | null
  breakElement: HTMLElement | null

  constructor() {
    this.p1Element = id("p1Score")
    this.p2Element = id("p2Score")
    this.breakElement = id("breakScore")

    let middle = id("hudMiddle")
    if (!middle && this.p1Element && this.p1Element.parentNode) {
      middle = document.createElement("div")
      middle.id = "hudMiddle"
      middle.className = "hudMiddle"
      this.p1Element.parentNode.insertBefore(middle, this.p2Element)
    }
    this.middleElement = middle
  }

  showOpponentUsage(usage?: Usage) {
    const panel = id("opponentUsage")
    if (!panel) return
    panel.hidden = !usage
    this.setText(id("opponentUsageText"), usage ? usageLabel(usage) : "")
  }

  setActivePlayer(active: 0 | 1 | 2) {
    this.p1Element?.classList.toggle("is-active", active === 1)
    this.p2Element?.classList.toggle("is-active", active === 2)
  }

  private setText(element: HTMLElement | null, text: string) {
    if (element) {
      element.textContent = text
    }
  }

  private scoreCell(element: HTMLElement | null, value: string, name?: string) {
    if (!element) return
    if (name) {
      const label = document.createElement("div")
      label.className = "hud-name"
      label.textContent = name
      element.append(label)
    }
    const digits = document.createElement("div")
    digits.className = "hud-value"
    digits.textContent = value
    element.append(digits)
  }

  updateBreak(score: number) {
    this.setText(this.p1Element, "")
    this.setText(this.p2Element, "")
    this.setText(this.middleElement, "")
    if (score > 0 && this.breakElement) {
      this.breakElement.textContent = ""
      this.breakElement.appendChild(document.createTextNode(t("Break")))
      this.breakElement.appendChild(document.createElement("br"))
      this.breakElement.appendChild(document.createTextNode(score.toString()))
    } else {
      this.setText(this.breakElement, "")
    }
  }

  updateScores(
    p1: number,
    p2: number,
    p1Name?: string,
    p2Name?: string,
    b: number = 0,
    hideScore: boolean = false,
    p1Star: boolean = false,
    p2Star: boolean = false
  ) {
    this.setText(this.p1Element, "")
    this.setText(this.p2Element, "")
    this.setText(this.middleElement, "")
    this.setText(this.breakElement, "")

    if (hideScore) {
      // Drill mode: show the player name only, no score count, no break.
      this.setText(this.p1Element, p1Name ?? "")
      return
    }

    const p1Str = p1Star ? `${p1}⭐` : `${p1}`
    const p2Str = p2Star ? `⭐${p2}` : `${p2}`

    if (p1Name || !p2Name) this.scoreCell(this.p1Element, p1Str, p1Name)
    if (p2Name) this.scoreCell(this.p2Element, p2Str, p2Name)
    if (p1Name && p2Name) this.scoreCell(this.middleElement, "", ":")

    if (b > 0) {
      this.setText(this.breakElement, t("Break: {score}", { score: b }))
    }
  }
}
