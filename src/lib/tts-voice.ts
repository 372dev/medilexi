/* Picks the most natural English voice the browser offers for SpeakButton.
   Without an explicit voice, Chrome on Windows falls back to the OS default
   (Microsoft David/Zira desktop voices), which sounds robotic. The CMI practice
   page ranks voices the same way and sounds clean in the same browser.

   Order of preference:
   - Edge "... Online (Natural)" neural voices
   - Chrome "Google US English" / "Google UK English ..." (network voices)
   - macOS / iOS "(Enhanced)" or "(Premium)" voices
   - any other network voice (localService false)
   - en-US over other English locales
   Plain loops only: tsconfig has no target, so ES5 rules apply. */

export interface VoiceLike {
  name: string
  lang: string
  localService?: boolean
}

export function scoreVoice(v: VoiceLike): number {
  const lang = (v.lang || '').toLowerCase().replace('_', '-')
  if (lang.indexOf('en') !== 0) return -1
  const n = (v.name || '').toLowerCase()
  let s = 0
  if (n.indexOf('natural') >= 0) s += 8
  if (n.indexOf('google') >= 0) s += 6
  if (n.indexOf('enhanced') >= 0 || n.indexOf('premium') >= 0) s += 5
  if (n.indexOf('online') >= 0) s += 2
  if (v.localService === false) s += 1
  if (lang === 'en-us') s += 3
  return s
}

export function pickVoice<T extends VoiceLike>(voices: T[]): T | null {
  let best: T | null = null
  let bestScore = -1
  for (let i = 0; i < voices.length; i++) {
    const s = scoreVoice(voices[i])
    if (s > bestScore) { best = voices[i]; bestScore = s }
  }
  return best
}
