import { Hud } from "../../src/view/hud"
import { Notification } from "../../src/view/notification"
import { BallTray } from "../../src/view/ball-tray"
import type { Container } from "../../src/container/container"

beforeEach(() => {
  history.replaceState(null, "", "?locale=zh-TW")
  document.body.innerHTML =
    '<div id="p1Score"></div><div id="p2Score"></div><div id="breakScore"></div><div id="notification"></div><div id="ballTray"><div id="ballTrayList"></div></div>'
})

test("the score and announcement render nicknames as text, not markup", () => {
  const name = "小華 <b>不是格式</b>"
  const hud = new Hud()
  hud.updateScores(2, 0, name, "阿明", 2)
  expect(document.getElementById("p1Score")?.textContent).toContain(name)
  expect(document.querySelector("#p1Score b")).toBeNull()
  expect(document.getElementById("breakScore")?.textContent).toBe("單桿得分：2")
  new Notification().show(
    { type: "Foul", title: "FOUL", subtext: "Potted Black instead of red" },
    0
  )
  expect(document.getElementById("notification")?.textContent).toContain(
    "應打進紅球，卻打進黑球"
  )
  new Notification().show({ type: "Info", title: name }, 0)
  expect(document.getElementById("notification")?.textContent).toContain(name)
  expect(document.querySelector("#notification b")).toBeNull()
})

test("shot history labels, counts, and the high-score tooltip are in Traditional Chinese", () => {
  const tray = new BallTray({
    linkFormatter: {
      getReplayUri: () => "https://example.test/replay",
      getHiScoreUri: () => "https://example.test/hi",
    },
  } as unknown as Container)
  tray.addShot(false, 0, [], {})
  tray.addShot(true, 1, [], {})
  tray.addShot(true, 2, [], {})
  tray.addBreak({}, 3)
  tray.addGame({})
  expect(
    Array.from(
      document.querySelectorAll<HTMLAnchorElement>("#ballTrayList a"),
      (a) => a.title
    )
  ).toEqual([
    "出桿",
    "進球 1 顆",
    "進球 2 顆",
    "單桿得分（3）",
    "最高分",
    "整場比賽",
  ])
})
