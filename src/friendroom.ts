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

if (room) {
  document.querySelector("h1")!.textContent = "加入好友房間"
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
  const links = document.querySelector<HTMLElement>("#room-links")!
  const share = document.querySelector<HTMLInputElement>("#invite-link")!
  document.querySelector<HTMLAnchorElement>("#host-link")!.href =
    friendMatchLink(invite, name, true).href
  share.value = invite.href
  share.onclick = () => share.select()
  links.hidden = false
  share.focus()
  share.select()
})
