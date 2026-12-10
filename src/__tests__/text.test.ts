import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { BADGE_FONTS, textWidth } from '../text.ts'

describe('textWidth', () => {
  const FONT_SIZE = 20

  test('measures an emoji once, whatever it is built from', () => {
    const plain = textWidth('🧪', FONT_SIZE)
    // each of these is one mark the reader sees
    for (const emoji of [
      '🖥️', // a variation selector after the pictograph
      '👨‍💻', // a joined sequence of three code points
      '🇺🇸', // a flag, built from a pair of regional indicators
    ]) {
      assert.equal(textWidth(emoji, FONT_SIZE), plain, emoji)
    }
  })

  test('measures an emoji against its own advance, not the table', () => {
    // emoji come from the reader's own font and advance further than anything
    // these tables hold, so the fallback would leave a badge too narrow
    for (const font of BADGE_FONTS) {
      const emoji = textWidth('🧪', FONT_SIZE, { font })
      const widest = Math.max(
        ...[...' !@#$%&WMm0'].map((c) => textWidth(c, FONT_SIZE, { font }))
      )
      assert.ok(
        emoji > widest,
        `${font}: expected an emoji (${emoji}) to pass the widest glyph in the table (${widest})`
      )
      // the same advance whichever face is asked for, since none of them
      // carries emoji and they all fall through to the reader's own
      assert.equal(emoji, textWidth('🧪', FONT_SIZE, { font: 'verdana' }))
    }
  })

  test('measures a non-breaking space as a space', () => {
    for (const font of BADGE_FONTS) {
      assert.equal(
        textWidth('\u00a0', FONT_SIZE, { font }),
        textWidth(' ', FONT_SIZE, { font }),
        `${font}: a non-breaking space should advance as a space does`
      )
    }
    // which is the point of it: a run of them survives being drawn, and is
    // measured at what it will actually take
    assert.equal(
      textWidth('\u00a0'.repeat(5), FONT_SIZE),
      textWidth('     ', FONT_SIZE)
    )
  })

  test('letterSpacing adds one gap between each pair of graphemes', () => {
    const plain = textWidth('ab🧪', FONT_SIZE)
    // three marks the reader sees, so two gaps between them; the one a
    // browser adds after the last is not ink, and would push the text off centre
    assert.equal(textWidth('ab🧪', FONT_SIZE, { letterSpacing: 2 }), plain + 4)
    assert.equal(textWidth('ab🧪', FONT_SIZE, { letterSpacing: -1 }), plain - 2)
    // a single mark has no gap to widen
    assert.equal(
      textWidth('a', FONT_SIZE, { letterSpacing: 5 }),
      textWidth('a', FONT_SIZE)
    )
  })

  test('still measures ASCII from the table', () => {
    // the glyphs are not all one width, which a fallback for everything
    // would have made them
    assert.ok(textWidth('W', FONT_SIZE) > textWidth('i', FONT_SIZE))
  })
})
