import {
  friendMatchLink,
  friendRoomId,
  inviteLink,
  newRoomId,
  normalizeNickname,
} from "./utils/friend-room"

import { trialLimit } from "./utils/trial-budget"

const form = document.querySelector<HTMLFormElement>("#room-form")!
const nickname = document.querySelector<HTMLInputElement>("#nickname")!
const settings = document.querySelector<HTMLFieldSetElement>("#settings")!
const submit = document.querySelector<HTMLButtonElement>("#room-submit")!
const page = new URL(location.href)
const room = friendRoomId(page.searchParams)
const trials = document.querySelector<HTMLInputElement>("[name=trialShots]")!
const limit = document.querySelector<HTMLInputElement>("[name=trialLimit]")!
const guide = document.querySelector<HTMLInputElement>("[name=advancedAim]")!
const mode = document.querySelector<HTMLSelectElement>("#guide-mode")!
const guideLimit =
  document.querySelector<HTMLInputElement>("[name=guideLimit]")!
function showGuideSettings() {
  document.querySelector<HTMLElement>("#guide-settings")!.hidden =
    !guide.checked
  guideLimit.disabled = !guide.checked || mode.value !== "limited"
  document.querySelector<HTMLElement>("#guide-limit-row")!.hidden =
    guideLimit.disabled
}
guide.addEventListener("change", showGuideSettings)
mode.addEventListener("change", showGuideSettings)
showGuideSettings()
function showLimit() {
  limit.disabled = !trials.checked
  document.querySelector<HTMLElement>("#limit-row")!.hidden = !trials.checked
}
trials.addEventListener("change", showLimit)
showLimit()

const heading = document.querySelector("h1")!
const intro = document.querySelector<HTMLElement>("#intro")!
const rule = document.querySelector<HTMLSelectElement>("#rule")!
const links = document.querySelector<HTMLElement>("#room-links")!
const share = document.querySelector<HTMLInputElement>("#invite-link")!
const feedback = document.querySelector<HTMLElement>("#copy-status")!

function describe(url: URL) {
  const params = url.searchParams
  const option = Array.from(rule.options).find(
    (o) => o.value === params.get("ruletype")
  )
  const guideDescription = params.has("guideLimit")
    ? `每人可預測 ${trialLimit(params.get("guideLimit"))} 次`
    : "預測線持續開啟"
  return [
    option?.textContent ?? "八號球",
    params.get("advancedAim") === "true" ? guideDescription : "",
    params.get("trialShots") === "true"
      ? `每人可試打 ${trialLimit(params.get("trialLimit"))} 次`
      : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

async function copyInvite() {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(share.value)
      return true
    } catch {
      // Clipboard permissions may be denied even on localhost.
    }
  }

  // HTTP LAN pages need a synchronous copy during the user's click.
  share.focus()
  share.select()
  try {
    return document.execCommand("copy")
  } catch {
    return false
  }
}

document.querySelector("#copy")!.addEventListener("click", async () => {
  feedback.textContent = (await copyInvite())
    ? "已複製邀請連結"
    : "已選取連結，請手動複製。"
})

document.querySelector("#edit")!.addEventListener("click", () => {
  links.hidden = true
  form.hidden = false
  heading.textContent = "建立好友房間"
  intro.textContent = "重新建立房間會產生新的邀請連結。"
  nickname.focus()
})

if (room) {
  intro.textContent = describe(page)
  heading.textContent = "加入好友房間"
  settings.hidden = true
  settings.disabled = true
  submit.textContent = "加入房間"
}

nickname.addEventListener("input", () => nickname.setCustomValidity(""))
form.addEventListener("submit", (event) => {
  event.preventDefault()
  const name = normalizeNickname(nickname.value)
  if (!name) {
    nickname.setCustomValidity("請輸入玩家暱稱。")
    nickname.reportValidity()
    return
  }
  if (room) {
    location.assign(friendMatchLink(page, name, false))
    return
  }

  const data = new FormData(form)
  const invite = inviteLink(
    page,
    newRoomId(),
    String(data.get("rule")),
    data.has("advancedAim"),
    data.has("trialShots"),
    limit.valueAsNumber,
    guideLimit.disabled ? undefined : guideLimit.valueAsNumber
  )
  form.hidden = true
  heading.textContent = "房間已建立"
  document.querySelector<HTMLAnchorElement>("#host-link")!.href =
    friendMatchLink(invite, name, true).href
  share.value = invite.href
  share.onclick = () => share.select()
  intro.textContent = describe(invite)
  feedback.textContent =
    page.hostname === "localhost" || page.hostname === "127.0.0.1"
      ? "本機房間，請在這台電腦的另一個分頁開啟。"
      : ""
  links.hidden = false
  document.querySelector<HTMLButtonElement>("#copy")!.focus()
})
