import { trialLimit, TRIAL_LIMIT } from "./trial-budget"

export const ROOM_RULES = ["eightball", "nineball", "snooker", "threecushion"]
const ROOM_ID = /^[a-f0-9]{32}$/

export function normalizeNickname(value: unknown): string {
  if (typeof value !== "string") return ""
  return Array.from(
    value
      .replace(/[\p{Cc}\p{Bidi_Control}]/gu, "")
      .normalize()
      .trim()
  )
    .slice(0, 24)
    .join("")
}

export function newRoomId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

export function friendRoomId(params: URLSearchParams): string | undefined {
  const id = params.get("room") ?? ""
  return ROOM_ID.test(id) ? id : undefined
}

export function inviteLink(
  page: URL,
  id: string,
  rule: string,
  advanced = false,
  trials = false,
  limit = TRIAL_LIMIT,
  guideLimit?: number
): URL {
  const url = new URL("room.html", page)
  url.searchParams.set("room", id)
  url.searchParams.set("ruletype", rule)
  url.searchParams.set("locale", "zh-TW")
  if (advanced) url.searchParams.set("advancedAim", "true")
  if (advanced && guideLimit !== undefined)
    url.searchParams.set("guideLimit", String(trialLimit(String(guideLimit))))
  if (trials) {
    url.searchParams.set("trialShots", "true")
    url.searchParams.set("trialLimit", String(trialLimit(String(limit))))
  }
  return url
}

export function roomServer(page: URL) {
  return `${page.protocol === "https:" ? "wss" : "ws"}://${page.host}`
}

// Old links may point at a different relay. Both seats must use this origin.
export function normalizeRoomTransport(page: URL) {
  const params = page.searchParams
  if (params.get("friendRoom") !== "true" && !params.has("websocketserver"))
    return
  params.delete("lobbyUrl")
  params.set("websocketserver", roomServer(page))
}

export function friendMatchLink(
  invite: URL,
  nickname: string,
  host: boolean
): URL {
  const room = friendRoomId(invite.searchParams)
  if (!room) throw new Error("Invalid friend room")
  const rule = invite.searchParams.get("ruletype") ?? ""
  const game = new URL("index.html", invite)
  const server = roomServer(invite)
  game.search = new URLSearchParams({
    friendRoom: "true",
    tableId: room,
    ruletype: ROOM_RULES.includes(rule) ? rule : "eightball",
    userId: room + (host ? "-1" : "-2"),
    "opponent.userId": room + (host ? "-2" : "-1"),
    userName: normalizeNickname(nickname),
    websocketserver: server,
    locale: "zh-TW",
  }).toString()
  if (host) game.searchParams.set("first", "true")
  // Three-cushion has a separate legacy proximity-scoring mode. Room trials
  // are optional and never change the official scoring rules.
  if (rule === "threecushion") game.searchParams.set("practice", "false")
  for (const option of ["advancedAim", "trialShots"]) {
    if (invite.searchParams.get(option) === "true")
      game.searchParams.set(option, "true")
  }
  if (
    game.searchParams.has("advancedAim") &&
    invite.searchParams.has("guideLimit")
  )
    game.searchParams.set(
      "guideLimit",
      String(trialLimit(invite.searchParams.get("guideLimit")))
    )
  if (game.searchParams.has("trialShots"))
    game.searchParams.set(
      "trialLimit",
      String(trialLimit(invite.searchParams.get("trialLimit")))
    )
  return game
}
