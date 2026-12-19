const LOBBY_BASE_URL = globalThis.location?.origin || "http://localhost"

export const LOBBY_URL = `${LOBBY_BASE_URL}/room.html`

export function getLobbyUrl(tournamentId?: string): string {
  if (!tournamentId) return LOBBY_URL

  const url = new URL(LOBBY_URL)
  url.searchParams.set("tournamentId", tournamentId)
  return url.toString()
}

export const ARENA_BASE_URL = LOBBY_BASE_URL
