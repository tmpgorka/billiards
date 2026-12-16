import { NchanClient, Subscription } from "@tailuge/messaging"

/** Keep the library's reconnect callback and notify the game before replay starts. */
export class RecoveryTransport extends NchanClient {
  onTableReconnect?: () => void

  override subscribeTable(
    ...args: Parameters<NchanClient["subscribeTable"]>
  ): Subscription {
    const subscription = super.subscribeTable(...args)
    const wrapped: Subscription = {
      stop: () => subscription.stop(),
      ready: subscription.ready,
      get lastEventId() {
        return subscription.lastEventId
      },
    }
    subscription.onReconnect = () => {
      if (!args[3]?.isSpectator) this.onTableReconnect?.()
      wrapped.onReconnect?.()
    }
    return wrapped
  }
}
