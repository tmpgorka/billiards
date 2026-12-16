/**
 * Minimal i18n for player-facing strings.
 *
 * English is the key: `t("Hit")` returns "Hit" when no translation exists, so a
 * missing entry degrades to readable English rather than a blank control. Only
 * non-English locales are stored, which keeps English from drifting out of sync
 * with the source strings it is keyed by.
 *
 * Locale selection order: `?locale=` query param (for testing and for sharing a
 * link in a given language), then the browser's preferred languages, then
 * English. Set `document.documentElement.lang` on load so assistive technology
 * announces the strings with the correct voice.
 *
 * Chinese ships as a single `zh` dictionary in Traditional characters: every
 * `zh-*` tag (zh-CN, zh-TW, zh-HK, zh-Hans, zh-Hant) matches on the language
 * subtag alone, so Simplified-browser visitors read Traditional too rather than
 * falling back to English. `zh-Hant` is advertised to the document so the
 * browser resolves Han-unified glyphs to Traditional forms instead of guessing
 * from the region.
 *
 * Japanese and Turkish use the billiards vocabulary players there actually
 * say, so loanwords stay loanwords: `ファウル`, `ボールインハンド`, `ブレイク`,
 * `リプレイ` in Japanese; `faul`, `seri` (a run of scoring) and `elde top`
 * (ball in hand) in Turkish. Labels stay short rather than literal.
 */

export const LOCALES = ["ko", "zh", "ja", "tr"] as const

export type Locale = (typeof LOCALES)[number]

const translations: Record<Locale, Record<string, string>> = {
  ko: {
    // Button labels are short by design. "Hit" is the shooting action; "Place
    // Ball" keeps the newline so the button still breaks across two lines.
    Hit: "공치기",
    "Place\nBall": "공놓기",
    // Notification dialog buttons and title headings. Dialog bodies (the
    // subtext) still stay in the source language. Where a label reads
    // naturally with a different word order, `{name}` placeholders keep the
    // English source grammatical while the translation stays native.
    "Back to Lobby": "로비로 돌아가기",
    "Back to Arena": "아레나로 돌아가기",
    // Arena upload in flight: the button is inert until the result is sent.
    "Uploading result…": "결과 업로드 중…",
    "New Game": "새 게임",
    Replay: "다시보기",
    Rematch: "재대결",
    // Foul badge: the opponent may place the cue ball anywhere before the
    // next shot. "자유구" is the established Korean billiards term.
    "Ball in hand": "자유구",
    // Bot-mode info badge: the player breaks/shoots first (선공 vs 선후공).
    "You first": "선공",
    // Points-race length (three-cushion/sagu): first to reach {score} points
    // wins, written in the Korean "선취 N점" style.
    "Race to: {score}": "선취 {score}점",
    // Notification titles (dialog headings). "파울" is the term Korean
    // billiards players actually use for a foul; "경기" (match) reads better
    // than "게임" for these headings.
    FOUL: "파울",
    "YOU WON": "승리",
    "YOU LOST": "패배",
    "GAME OVER": "경기 종료",
    "Concede Game": "경기 기권",
    "Replay Complete": "다시보기 완료",
    "Waiting for opponent to join": "상대 입장 대기 중",
    // Concede confirmation.
    Concede: "기권",
    "Play on": "계속하기",
    // Three-cushion break prompt: stop and take the win, or carry the run on.
    "Declare win": "승리 선언",
    "Continue break": "이어서 치기",
    // Reveal (card game) game over.
    "Update Deck": "덱 바꾸기",
    // Banner controls.
    "Share replay link": "리플레이 링크 공유",
    share: "공유",
    upload: "업로드",
    "Break : {score}": "브레이크: {score}",
    "Open high break {score}": "하이브레이크 {score} 보기",
    // Caption under the crossed swords in the lobby chip that tells an incoming
    // challenger to accept.
    "Accept challenge": "도전 수락",
  },
  // Traditional Chinese, in the vocabulary Taiwanese billiards players use:
  // 母球 (cue ball), 自由球 (ball in hand), 出桿 (stroke), 單桿 (a break/run).
  zh: {
    Hit: "擊球",
    eightball: "八號球",
    nineball: "九號球",
    snooker: "司諾克",
    threecushion: "三顆星",
    sagu: "四球",
    libre: "自由球局",
    solids: "實心球",
    stripes: "條紋球",
    Shot: "出桿",
    "{count} pot": "進球 {count} 顆",
    "{count} pots": "進球 {count} 顆",
    "break({score})": "單桿得分（{score}）",
    "Whole Game": "整場比賽",
    "hi score": "最高分",
    Break: "單桿得分",
    "Break: {score}": "單桿得分：{score}",
    "Friend room": "好友房間",
    "Shot history": "出桿紀錄",
    "Earlier shots": "查看較早的出桿",
    "Later shots": "查看較新的出桿",
    "{rule}, {p1} vs {p2}": "{rule}：{p1} 對 {p2}",
    "No ball hit": "未碰到任何目標球",
    "Cue ball potted": "母球落袋",
    "White potted": "白球落袋",
    "Wrong ball hit first": "母球先碰到錯誤的目標球",
    "Wrong group hit first": "母球先碰到對方花色的球",
    "No cushion after contact": "碰球後未進球，也沒有球碰庫",
    "Hitting the 8-ball first is a foul": "此時先碰八號球屬於犯規",
    "Must hit 8-ball first": "必須先碰八號球",
    "8-ball pocketed on foul": "犯規時打進八號球",
    "opponent conceded": "對手認輸",
    "You conceded": "你已認輸",
    "System error": "系統錯誤",
    "please return to lobby": "請返回大廳",
    "Black respotted": "黑球已重置",
    "Scores level — ball in hand from the D": "雙方同分，可在 D 區內擺放母球",
    "Hit red instead of colour": "應打彩球，卻先碰到紅球",
    "Red potted instead of colour": "應打進彩球，卻打進紅球",
    "Hit {ball} instead of red": "應打紅球，卻先碰到{ball}",
    "Potted {balls}": "打進了{balls}",
    "Potted {ball} instead of {target}": "應打進{target}，卻打進{ball}",
    Yellow: "黃球",
    Green: "綠球",
    Brown: "棕球",
    Blue: "藍球",
    Pink: "粉紅球",
    Black: "黑球",
    red: "紅球",
    "Ball {id}": "{id} 號球",
    "Foul ({points} points)": "犯規（{points} 分）",
    "Foul: Contacted the opponent's cue ball!": "犯規：碰到對手的母球",
    "Foul: No ball hit": "犯規：未碰到任何球",
    "Target Reached": "已達目標分數",
    "Declare win or continue break": "可宣告勝利，或繼續出桿",
    "game will end": "比賽將結束",
    "opponent will win": "對手將獲勝",
    "Score: {score}": "得分：{score}",
    "(Avg: {avg} - {innings} inn)": "（平均 {avg}，共 {innings} 局）",
    "Player 1": "玩家一",
    "Player 2": "玩家二",
    "Playing vs 🦞 {name}": "與 🦞 {name} 對戰",
    "🔌": "🔌 對手已斷線",
    "⚡": "⚡ 對手已重新連線",
    Close: "關閉",
    "Clear debug log": "清除除錯紀錄",
    "Chat input": "聊天輸入",
    "Chat message input": "輸入聊天訊息",
    "Emoji messages": "表情符號",
    "Send chat message": "傳送聊天訊息",
    "Switch to emoji mode": "切換至表情符號",
    "Switch to text mode": "切換至文字",
    "Close chat input": "關閉聊天輸入",
    "Hit cue ball": "出桿",
    "tilt angle": "球桿角度",
    "Cue elevation": "球桿仰角",
    "power slider": "力道",
    menu: "選單",
    Menu: "選單",
    comment: "留言",
    Comment: "留言",
    diagram: "球路圖",
    Diagram: "球路圖",
    fullscreen: "全螢幕",
    Fullscreen: "全螢幕",
    "fast forward": "快轉",
    "Fast forward": "快轉",
    concede: "認輸",
    "shot analysis": "出桿分析",
    "Shot analysis": "出桿分析",
    "chromeless (L)": "隱藏介面（L）",
    "Toggle chromeless mode": "切換介面顯示",
    help: "說明",
    Help: "說明",
    view: "視角",
    "Toggle camera view": "切換視角",
    "Decline challenge": "拒絕挑戰",
    Lobby: "大廳",
    "Multiplayer Lobby": "多人對戰大廳",
    "Online:": "在線玩家：",
    "CHALLENGE FROM {name}": "{name} 發來挑戰",
    "Send {emoji}": "傳送 {emoji}",
    "Practice shot": "試打",
    "Practice shots remaining: {count}": "剩餘試打：{count} 次",
    "Use this shot": "採用為正式一桿",
    "Restore table": "恢復試打前球局",
    "Practice shot in progress": "正在試打，不影響正式球局",
    "Practice shot finished. Use the result or restore the table.":
      "試打已結束。可採用結果，或恢復試打前的球局。",
    // 擺球 is how Taiwanese players say "place a ball", so the label reads as
    // one phrase and keeps no line break: split 放置 / 母球 reads like a caption
    // and 放置 alone is stiffer than the billiards-native verb.
    "Place\nBall": "擺母球",
    "Back to Lobby": "返回大廳",
    "Back to Arena": "返回球場",
    "Uploading result…": "正在上傳結果…",
    "New Game": "新對局",
    Replay: "重播",
    // 再戰 is the idiomatic challenge wording, and shorter than 再次對戰.
    Rematch: "再戰",
    "Ball in hand": "自由球",
    // Bot-mode info badge: the player breaks first.
    "You first": "你先攻",
    // Points-race length, in the "搶 N 分" (race to N) style.
    "Race to: {score}": "搶 {score} 分",
    FOUL: "犯規",
    "YOU WON": "勝利",
    "YOU LOST": "落敗",
    "GAME OVER": "比賽結束",
    // Conceding is 認輸 (admitting defeat); the confirmation button reuses it.
    "Concede Game": "認輸",
    "Replay Complete": "重播結束",
    "Waiting for opponent to join": "等待對手加入",
    Concede: "認輸",
    "Play on": "繼續比賽",
    // Three-cushion break prompt: stop and take the win, or carry the run on.
    "Declare win": "宣告勝利",
    "Continue break": "繼續出桿",
    // Reveal (card game) game over.
    "Update Deck": "更換牌組",
    "Share replay link": "分享重播連結",
    share: "分享",
    upload: "上傳",
    // High-break banner: 單桿 is the carom/snooker term for a single run.
    "Break : {score}": "單桿：{score}",
    "Open high break {score}": "查看最高單桿 {score}",
    // Caption under the crossed swords in the lobby chip that tells an incoming
    // challenger to accept.
    "Accept challenge": "接受挑戰",
  },
  ja: {
    Hit: "撞く",
    // Japanese labels read as one phrase, so no line break (as in zh).
    "Place\nBall": "ボールを置く",
    "Back to Lobby": "ロビーに戻る",
    "Back to Arena": "アリーナに戻る",
    "Uploading result…": "結果をアップロード中…",
    "New Game": "新しいゲーム",
    Replay: "リプレイ",
    // 再戦 is the familiar gaming word; リマッチ reads as a transliteration.
    Rematch: "再戦",
    // Established pool loanword; フリーボール is also heard.
    "Ball in hand": "ボールインハンド",
    "You first": "あなたが先攻",
    "Race to: {score}": "先取 {score} 点",
    FOUL: "ファウル",
    "YOU WON": "勝利",
    "YOU LOST": "敗北",
    "GAME OVER": "ゲーム終了",
    "Concede Game": "試合を棄権",
    "Replay Complete": "リプレイ完了",
    // 対戦相手 rather than 相手 in a full sentence.
    "Waiting for opponent to join": "対戦相手の参加を待っています",
    Concede: "棄権",
    "Play on": "続ける",
    "Declare win": "勝利を宣言",
    "Continue break": "ブレイクを続ける",
    "Update Deck": "デッキを更新",
    "Share replay link": "リプレイリンクを共有",
    share: "共有",
    upload: "アップロード",
    "Break : {score}": "ブレイク：{score}",
    "Open high break {score}": "最高ブレイク {score} を見る",
    "Accept challenge": "挑戦を受ける",
  },
  // Turkish billiards usage: faul (foul), seri (a run/break), elde top (ball in
  // hand). "Vur" is the short action verb; "vuruş" is the noun for a stroke and
  // reads too long on a button.
  tr: {
    Hit: "Vur",
    "Place\nBall": "Topu yerleştir",
    "Back to Lobby": "Lobiye dön",
    "Back to Arena": "Arenaya dön",
    "Uploading result…": "Sonuç yükleniyor…",
    "New Game": "Yeni oyun",
    Replay: "Tekrar izle",
    Rematch: "Rövanş",
    "Ball in hand": "Elde top",
    // Conversational on purpose, which suits an online game badge.
    "You first": "Sen başla",
    "Race to: {score}": "Hedef: {score}",
    FOUL: "FAUL",
    "YOU WON": "KAZANDIN",
    "YOU LOST": "KAYBETTİN",
    "GAME OVER": "OYUN BİTTİ",
    "Concede Game": "Oyundan çekil",
    "Replay Complete": "Tekrar izleme tamamlandı",
    "Waiting for opponent to join": "Rakibin katılması bekleniyor",
    Concede: "Pes et",
    "Play on": "Devam et",
    "Declare win": "Galibiyeti ilan et",
    "Continue break": "Seriye devam et",
    "Update Deck": "Desteyi güncelle",
    "Share replay link": "Tekrar izleme bağlantısını paylaş",
    share: "Paylaş",
    upload: "Yükle",
    "Break : {score}": "Seri: {score}",
    "Open high break {score}": "En yüksek seriyi gör: {score}",
    "Accept challenge": "Meydan okumayı kabul et",
  },
}

// Document language, when the locale code alone is too coarse for the browser
// to pick the right script: `zh` is Traditional here, so advertise `zh-Hant`.
const HTML_LANG: Partial<Record<Locale, string>> = { zh: "zh-Hant" }

function fromTag(tag: string | undefined | null): Locale | undefined {
  if (!tag) return undefined
  const language = tag.toLowerCase().split("-")[0]
  return LOCALES.find((locale) => locale === language)
}

function fromBrowser(): Locale | undefined {
  const tags = navigator.languages?.length
    ? navigator.languages
    : [navigator.language]
  for (const tag of tags) {
    const locale = fromTag(tag)
    if (locale) return locale
  }
  return undefined
}

let resolved: Locale | undefined

/** Current locale, or undefined when English is in use. */
export function currentLocale(): Locale | undefined {
  if (resolved === undefined) {
    const requested = new URLSearchParams(location.search).get("locale")
    // An explicit ?locale= is authoritative: one we do not ship resolves to
    // English rather than silently falling back to the browser language, which
    // would make the result depend on the visitor's OS.
    resolved = requested ? fromTag(requested) : fromBrowser()
  }
  return resolved
}

/**
 * Translate an English source string, falling back to the string itself.
 * Optional `params` fill `{name}` placeholders (e.g. a score).
 */
export function t(
  key: string,
  params?: Record<string, string | number>
): string {
  const locale = currentLocale()
  const dictionary = locale ? translations[locale] : undefined
  const template =
    dictionary && Object.prototype.hasOwnProperty.call(dictionary, key)
      ? dictionary[key]
      : key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match
  )
}

/** Localize older wire-format game messages without changing their stored keys. */
export function gameMessage(message: string): string {
  if (currentLocale() !== "zh") return t(message)
  const flat = t(message)
  if (flat !== message) return flat
  const foul = /^Foul \((\d+) points\)$/.exec(message)
  if (foul) return t("Foul ({points} points)", { points: foul[1] })
  const hit = /^Hit (\w+|Ball \d+) instead of red$/.exec(message)
  if (hit) return t("Hit {ball} instead of red", { ball: colourLabel(hit[1]) })
  const pot = /^Potted (.+?)(?: instead of (.+))?$/.exec(message)
  if (pot) {
    const balls = pot[1].split(", ").map(colourLabel).join("、")
    return pot[2]
      ? t("Potted {ball} instead of {target}", {
          ball: balls,
          target: colourLabel(pot[2]),
        })
      : t("Potted {balls}", { balls })
  }
  return message
}

function colourLabel(label: string): string {
  const ball = /^Ball (\d+)$/.exec(label)
  return ball ? t("Ball {id}", { id: ball[1] }) : t(label)
}

export function localizeGameControls(root: ParentNode): void {
  for (const element of root.querySelectorAll<HTMLElement>(
    "[data-game-text]"
  )) {
    element.textContent = t(element.dataset.gameText!)
  }
  for (const element of root.querySelectorAll(
    "[title], [aria-label], [placeholder]"
  )) {
    for (const attribute of ["title", "aria-label", "placeholder"]) {
      const original = element.getAttribute(attribute)?.split("\n")[0]
      if (!original) continue
      const translated = t(original)
      if (translated !== original) element.setAttribute(attribute, translated)
    }
  }
}

if (typeof document !== "undefined") {
  const locale = currentLocale()
  document.documentElement.lang = locale ? (HTML_LANG[locale] ?? locale) : "en"
}
