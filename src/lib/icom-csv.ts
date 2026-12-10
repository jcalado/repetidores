/**
 * Icom memory-channel CSV, in the ID-5100 layout that Icom's CS programming
 * software imports (and that RepeaterBook's "ID-5100" export uses).
 *
 * Icom D-STAR radios work FM and DV only, so a channel that carries neither is
 * left out. A repeater carrying both is written as DV.
 */

export type IcomChannel = {
  /** Channel name; folded to ASCII and cut to the radio's 16 characters. */
  name: string
  callsign: string
  modes?: string[]
  /** Output (radio RX) frequency in MHz. */
  outputFrequency?: number
  /** Input (radio TX) frequency in MHz. */
  inputFrequency?: number
  /** CTCSS tone in Hz. */
  tone?: number
  dstarModule?: string
  dstarGateway?: string
}

const HEADER = [
  "CH No",
  "Frequency",
  "Dup",
  "Offset",
  "TS",
  "Mode",
  "Name",
  "SKIP",
  "TONE",
  "Repeater Tone",
  "TSQL Frequency",
  "DTCS Code",
  "DTCS Polarity",
  "DV SQL",
  "DV CSQL Code",
  "Your Call Sign",
  "RPT1 Call Sign",
  "RPT2 Call Sign",
]

const NAME_LENGTH = 16
const DEFAULT_TONE = "88.5Hz"

const csvEscape = (value: string) =>
  /[",\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value

/** Radio text is 7-bit ASCII: fold accents, drop anything else. */
const asciiFold = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s+/g, " ")
    .trim()

/** Mode the radio should use, or null when it cannot work the channel. */
export function icomMode(modes: string[] | undefined): "FM" | "DV" | null {
  const up = (modes ?? []).map((m) => m.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  if (up.includes("DSTAR")) return "DV"
  if (up.includes("FM")) return "FM"
  return null
}

/** Largest standard tuning step the frequency sits on. */
function tuningStep(hz: number): string {
  if (hz % 12500 === 0) return "12.5kHz"
  if (hz % 6250 === 0) return "6.25kHz"
  return "5kHz"
}

/**
 * D-STAR call: the station call padded to 7 characters plus a module letter.
 * Without a stored module, the band decides (A 23 cm, B 70 cm, C 2 m).
 */
function dstarCall(callsign: string, module: string): string {
  return callsign.toUpperCase().slice(0, 7).padEnd(7, " ") + module
}

function bandModule(mhz: number): string {
  if (mhz >= 1240) return "A"
  if (mhz >= 420) return "B"
  return "C"
}

/**
 * Builds the CSV text. Channels without a frequency, or in a mode the radio
 * cannot use, are skipped; CH No runs contiguously from 0 over the rest.
 */
export function buildIcomCsv(channels: IcomChannel[]): { csv: string; count: number } {
  const lines = [HEADER.join(",")]
  let count = 0

  for (const ch of channels) {
    const mode = icomMode(ch.modes)
    const rx = ch.outputFrequency
    if (!mode || typeof rx !== "number" || !Number.isFinite(rx) || rx <= 0) continue

    const rxHz = Math.round(rx * 1e6)
    const tx = ch.inputFrequency
    const txHz = typeof tx === "number" && Number.isFinite(tx) && tx > 0 ? Math.round(tx * 1e6) : rxHz
    const shift = txHz - rxHz
    const dup = shift > 0 ? "DUP+" : shift < 0 ? "DUP-" : "OFF"

    const hasTone = mode === "FM" && typeof ch.tone === "number" && ch.tone > 0
    const tone = hasTone ? `${(ch.tone as number).toFixed(1)}Hz` : DEFAULT_TONE

    const isDv = mode === "DV"
    const dvModule = (ch.dstarModule || bandModule(rx)).toUpperCase()
    const gateway = ch.dstarGateway?.trim()

    const fields = [
      String(count++),
      (rxHz / 1e6).toFixed(6),
      dup,
      (Math.abs(shift) / 1e6).toFixed(6),
      tuningStep(rxHz),
      mode,
      asciiFold(ch.name || ch.callsign).slice(0, NAME_LENGTH).trimEnd(),
      "OFF", // SKIP
      hasTone ? "TONE" : "OFF",
      tone, // Repeater Tone
      tone, // TSQL Frequency
      "023",
      "BOTH N",
      "OFF", // DV SQL
      "0", // DV CSQL Code
      isDv ? "CQCQCQ" : "",
      isDv ? dstarCall(ch.callsign, dvModule) : "",
      isDv ? (gateway ? gateway.toUpperCase() : dstarCall(ch.callsign, "G")) : "",
    ].map(csvEscape)
    lines.push(fields.join(","))
  }

  return { csv: lines.join("\r\n") + "\r\n", count }
}
