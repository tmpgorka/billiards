import { NchanClient, Subscription } from "@tailuge/messaging"
import { RecoveryTransport } from "../../src/network/client/recoverytransport"

describe("table transport recovery boundary", () => {
  afterEach(() => jest.restoreAllMocks())

  it("arms the game before the transport's existing reconnect handler", () => {
    const original: Subscription = {
      ready: Promise.resolve(),
      stop: jest.fn(),
      lastEventId: "opaque-cursor",
    }
    jest
      .spyOn(NchanClient.prototype, "subscribeTable")
      .mockReturnValue(original)
    const transport = new RecoveryTransport("http://localhost")
    const order: string[] = []
    transport.onTableReconnect = () => order.push("game")
    const wrapped = transport.subscribeTable("table", "self", () => {})
    wrapped.onReconnect = () => order.push("transport")

    original.onReconnect?.()

    expect(order).toEqual(["game", "transport"])
    expect(wrapped.lastEventId).toBe("opaque-cursor")
    expect(wrapped.ready).toBe(original.ready)
    wrapped.stop()
    expect(original.stop).toHaveBeenCalledTimes(1)
  })

  it("does not start player recovery for spectator subscriptions", () => {
    const original: Subscription = { ready: Promise.resolve(), stop: jest.fn() }
    jest
      .spyOn(NchanClient.prototype, "subscribeTable")
      .mockReturnValue(original)
    const transport = new RecoveryTransport("http://localhost")
    transport.onTableReconnect = jest.fn()
    const wrapped = transport.subscribeTable("table", "watcher", () => {}, {
      isSpectator: true,
    })
    wrapped.onReconnect = jest.fn()
    original.onReconnect?.()
    expect(transport.onTableReconnect).not.toHaveBeenCalled()
    expect(wrapped.onReconnect).toHaveBeenCalledTimes(1)
  })
})
