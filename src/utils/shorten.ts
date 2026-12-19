// Identity params name the person who recorded the game. They must not be
// stored in a shared link, or the name shows up for every watcher.
const IDENTITY_PARAMS = ["userName", "userId"]

/** Returns the URL's query string (with leading "?"), minus identity params. */
export function shareableQuery(url: string): string {
  const params = new URL(url).searchParams
  for (const key of IDENTITY_PARAMS) {
    params.delete(key)
  }
  const query = params.toString()
  return query ? `?${query}` : ""
}

// Keep replay data on this site and omit player identity from shared URLs.
export function shorten(url, action) {
  const replay = new URL(url, globalThis.location?.href)
  replay.search = shareableQuery(replay.href)
  return action(replay.href)
}

export function share(url) {
  const shareData = {
    title: "Billiards",
    url: url,
  }
  if (navigator.canShare?.(shareData)) {
    navigator
      .share(shareData)
      .then(() => console.log("shared successfully"))
      .catch((e) => {
        console.log("Error: " + e)
      })
    return `link shared`
  }
  navigator.clipboard?.writeText(url)
  return `Replay link copied to clipboard <a href="${url}">${url}</a>`
}
