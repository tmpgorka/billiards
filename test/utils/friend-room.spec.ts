import {
  friendMatchLink,
  inviteLink,
  normalizeNickname,
  normalizeRoomTransport,
} from "../../src/utils/friend-room"

const room = "1a".repeat(16)

test("players choose separate Unicode nicknames without editing the same invite", () => {
  const from = new URL("https://game.example/dist/room.html")
  const invite = inviteLink(from, room, "eightball", true, true)
  const host = friendMatchLink(invite, "  王小明 🎱  ", true).searchParams
  const guest = friendMatchLink(invite, "林＆陳 + 朋友", false).searchParams
  expect(invite.searchParams.has("userName")).toBe(false)
  expect(host.get("userName")).toBe("王小明 🎱")
  expect(guest.get("userName")).toBe("林＆陳 + 朋友")
  expect(host.get("userId")).toBe(guest.get("opponent.userId"))
  expect(guest.get("userId")).toBe(host.get("opponent.userId"))
  expect(host.has("first")).toBe(true)
  expect(guest.has("first")).toBe(false)
  for (const seat of [host, guest]) {
    expect(seat.get("tableId")).toBe(room)
    expect(seat.get("advancedAim")).toBe("true")
    expect(seat.get("trialShots")).toBe("true")
    expect(seat.has("practice")).toBe(false)
    expect(seat.get("locale")).toBe("zh-TW")
  }
})

test("both aids are off unless the room asked for them", () => {
  const invite = inviteLink(
    new URL("https://game.example/room.html"),
    room,
    "nineball"
  )
  const options = friendMatchLink(invite, "朋友", false).searchParams
  expect(options.has("advancedAim")).toBe(false)
  expect(options.has("trialShots")).toBe(false)
  expect(options.get("ruletype")).toBe("nineball")
})

test("nickname handling preserves Unicode and limits control characters and length", () => {
  expect(normalizeNickname(null)).toBe("")
  expect(normalizeNickname("　繁\u202e體\n中文　")).toBe("繁體中文")
  expect(normalizeNickname("🎱".repeat(25))).toBe("🎱".repeat(24))
})

test("three-cushion uses official scoring whether or not trials are enabled", () => {
  const page = new URL("https://game.example/room.html")
  for (const trials of [false, true]) {
    const invite = inviteLink(page, room, "threecushion", false, trials)
    const params = friendMatchLink(invite, "好友", true).searchParams
    expect(params.get("practice")).toBe("false")
    expect(params.has("trialShots")).toBe(trials)
  }
})

test("both seats inherit the trial count and old invites default to ten", () => {
  const invite = inviteLink(
    new URL("http://localhost/room.html"),
    room,
    "eightball",
    true,
    true,
    23
  )
  for (const host of [true, false]) {
    expect(
      friendMatchLink(invite, "好友", host).searchParams.get("trialLimit")
    ).toBe("23")
  }
  invite.searchParams.delete("trialLimit")
  expect(
    friendMatchLink(invite, "好友", false).searchParams.get("trialLimit")
  ).toBe("10")
})

test("limited guides are optional and have their own limit on both seats", () => {
  const base = new URL("http://localhost/room.html")
  const limited = inviteLink(base, room, "eightball", true, true, 4, 2)
  for (const host of [true, false]) {
    const p = friendMatchLink(limited, "玩家", host).searchParams
    expect(p.get("guideLimit")).toBe("2")
    expect(p.get("trialLimit")).toBe("4")
  }
  expect(
    inviteLink(base, room, "eightball", false, false, 10, 2).searchParams.has(
      "guideLimit"
    )
  ).toBe(false)
  const always = friendMatchLink(
    inviteLink(base, room, "eightball", true),
    "玩家",
    true
  )
  expect(always.searchParams.get("advancedAim")).toBe("true")
  expect(always.searchParams.has("guideLimit")).toBe(false)
})

test.each([
  ["https://192.168.1.109:18088", "wss://192.168.1.109:18088"],
  ["https://10.0.0.20:18088", "wss://10.0.0.20:18088"],
  ["https://172.31.1.5", "wss://172.31.1.5"],
  ["https://100.123.2.69:18088", "wss://100.123.2.69:18088"],
  ["https://newpbz:18088", "wss://newpbz:18088"],
  ["https://newpbz.example.ts.net", "wss://newpbz.example.ts.net"],
  ["https://pool.pbz.pp.ua", "wss://pool.pbz.pp.ua"],
  ["http://localhost:18088", "ws://localhost:18088"],
  ["https://game.example", "wss://game.example"],
])("friend room transport for %s", (base, expected) => {
  const invite = inviteLink(new URL(base), room, "eightball")
  for (const host of [true, false]) {
    const game = friendMatchLink(invite, "玩家", host)
    expect(game.searchParams.get("websocketserver")).toBe(expected)
  }
})

test("HTTP LAN rooms use the page host and port for both seats", () => {
  const page = new URL("https://192.168.1.109:18088/room.html")
  page.protocol = "http:"
  const invite = inviteLink(page, room, "eightball")
  for (const host of [true, false]) {
    const game = friendMatchLink(invite, "玩家", host)
    const server = new URL(game.searchParams.get("websocketserver")!)
    expect(server.protocol).toBe("ws:")
    expect(server.host).toBe(page.host)
  }
})

test("old game links cannot split the two seats across different relays", () => {
  const invite = inviteLink(new URL("https://pool.pbz.pp.ua/room.html"), room, "eightball", true, false, 10, 3)
  for (const host of [true, false]) {
    const game = friendMatchLink(invite, host ? "房主" : "朋友", host)
    const expected = game.href
    game.searchParams.set("websocketserver", "wss://old.example")
    game.searchParams.set("lobbyUrl", "https://old.example")
    normalizeRoomTransport(game)
    expect(game.href).toBe(expected)
  }
})

test("single-player links stay offline", () => {
  const page = new URL("https://pool.pbz.pp.ua/index.html?ruletype=eightball")
  normalizeRoomTransport(page)
  expect(page.searchParams.has("websocketserver")).toBe(false)
})
