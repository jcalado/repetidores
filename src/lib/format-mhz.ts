/**
 * Format a frequency in MHz for display: three decimals, or four when the
 * frequency needs them.
 *
 * 12.5 kHz channels such as 438.3875 do not fit in three decimals, and
 * `toFixed(3)` rounds them up or down unpredictably because the value sits on a
 * rounding boundary that binary floating point cannot represent exactly.
 * 438.650 stays "438.650"; 438.3875 stays "438.3875".
 */
export function formatMhz(mhz: number): string {
  if (!Number.isFinite(mhz)) return ""
  const tenThousandths = Math.round(mhz * 10000)
  return (tenThousandths / 10000).toFixed(tenThousandths % 10 === 0 ? 3 : 4)
}
