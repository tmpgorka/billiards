import {
  friendMatchLink,
  friendRoomId,
  inviteLink,
  newRoomId,
  normalizeNickname,
} from "./utils/friend-room"

const form = document.querySelector<HTMLFormElement>("#room-form")!
const nickname = document.querySelector<HTMLInputElement>("#nickname")!
const settings = document.querySelector<HTMLFieldSetElement>("#settings")!
const submit = document.querySelector<HTMLButtonElement>("#room-submit")!
const page = new URL(location.href)
const room = friendRoomId(page.searchParams)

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
  return [
    option?.textContent ?? "八號球",
    params.get("advancedAim") === "true" ? "進階預測線" : "",
    params.get("trialShots") === "true" ? "每人可試打 10 次" : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

document.querySelector("#copy")!.addEventListener("click", async () => {
  share.select()
  try {
    await navigator.clipboard.writeText(share.value)
    feedback.textContent = "已複製邀請連結"
  } catch {
    share.focus()
    share.select()
    feedback.textContent = "已選取連結，請手動複製。"
  }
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
    data.has("trialShots")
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
