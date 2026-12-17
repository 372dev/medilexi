import { describe, it, expect } from 'vitest'
import { pickVoice, scoreVoice } from '../tts-voice'

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService })

describe('pickVoice', () => {
  it('prefers Google US English over the Windows desktop default in Chrome', () => {
    const list = [
      v('Microsoft David - English (United States)', 'en-US'),
      v('Microsoft Zira - English (United States)', 'en-US'),
      v('Google Deutsch', 'de-DE', false),
      v('Google US English', 'en-US', false),
      v('Google UK English Female', 'en-GB', false),
    ]
    expect(pickVoice(list)?.name).toBe('Google US English')
  })

  it('prefers an Edge Natural voice', () => {
    const list = [
      v('Microsoft David - English (United States)', 'en-US'),
      v('Microsoft Aria Online (Natural) - English (United States)', 'en-US', false),
      v('Google US English', 'en-US', false),
    ]
    expect(pickVoice(list)?.name).toContain('Aria Online (Natural)')
  })

  it('prefers an enhanced Apple voice over a compact one', () => {
    const list = [v('Samantha', 'en-US'), v('Ava (Enhanced)', 'en-US')]
    expect(pickVoice(list)?.name).toBe('Ava (Enhanced)')
  })

  it('never picks a non-English voice', () => {
    expect(pickVoice([v('Google 한국의', 'ko-KR', false)])).toBeNull()
    expect(scoreVoice(v('Google français', 'fr-FR', false))).toBe(-1)
  })

  it('falls back to any English voice', () => {
    expect(pickVoice([v('Daniel', 'en_GB')])?.name).toBe('Daniel')
  })
})
