import { localizeGameControls } from "./utils/i18n"
import { BrowserContainer } from "./container/browsercontainer"
import { normalizeRoomTransport } from "./utils/friend-room"
import { AngleInput } from "./view/dom/angleinput"
import { getCanvas } from "./utils/dom"
import { VERSION } from "./utils/version"
import { NetworkLogger } from "./utils/network-logger"

customElements.define("angle-input", AngleInput)

NetworkLogger.init()
initialise()

function initialise() {
  console.log("Version:", VERSION)
  console.log(globalThis.location.href)
  localizeGameControls(document)
  const canvas3d = getCanvas("viewP1")!
  const page = new URL(location.href)
  normalizeRoomTransport(page)
  if (page.href !== location.href) history.replaceState(history.state, "", page)
  const params = page.searchParams
  const browserContainer = new BrowserContainer(canvas3d, params)
  browserContainer.start()
}
