import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { objectEntries } from 'ts-extras'

import {
  InvalidBadgeError,
  validateBadgeOptions,
  validateItems,
  validateStyle,
} from '../badge-options.ts'
import type { BadgeItem } from '../render.ts'

/**
 * Asserts `fn` rejects the input, for the reason `text` names.
 *
 * Matched as a substring, so these do not break when an example or a link in
 * a message is reworded — only when the reason itself changes. A loop passes
 * the input it is on as `message`, so a failure names it.
 */
const rejects = (
  fn: () => unknown,
  text: string,
  message = `expected an InvalidBadgeError containing: ${text}`
) =>
  assert.throws(
    fn,
    (error: unknown) =>
      error instanceof InvalidBadgeError && error.message.includes(text),
    message
  )

describe('validateItems', () => {
  test('passes items it can draw through unchanged', () => {
    const ITEMS = [
      { icon: 'git-commit', value: '370' },
      { value: 'stable' },
      { icon: 'star' },
    ] satisfies BadgeItem[]
    assert.deepEqual(validateItems(ITEMS), ITEMS)
  })

  test('rejects no items, and more than it will render', () => {
    rejects(() => validateItems([]), 'a badge needs at least one item')
    const SEVEN = Array.from({ length: 7 }, () => ({
      icon: 'star',
      value: '1',
    })) satisfies BadgeItem[]
    rejects(() => validateItems(SEVEN), 'at most 6 items')
    // six is the limit, not past it
    assert.equal(validateItems(SEVEN.slice(0, 6)).length, 6)
  })

  test('rejects an unknown icon', () => {
    for (const item of [
      { icon: 'nope', value: '1' }, // beside a value
      { icon: 'nope' }, // an icon alone still has to be one
    ] satisfies BadgeItem[]) {
      rejects(
        () => validateItems([item]),
        'unknown icon "nope"',
        JSON.stringify(item)
      )
    }
  })

  test('rejects an item with nothing to draw', () => {
    rejects(
      // @ts-expect-error the types require an icon or a value; plain JS can omit both
      () => validateItems([{}]),
      'an item needs an icon, a value, or both'
    )
    rejects(
      () => validateItems([{ value: '' }]),
      'an item needs an icon, a value, or both'
    )
    // beside an icon, an empty value would draw a gap: leaving it out is how
    // an icon stands alone
    rejects(
      () => validateItems([{ icon: 'star', value: '' }]),
      'value for "star" must not be empty'
    )
  })

  test('rejects an over-long value', () => {
    const AT_LIMIT = '1'.repeat(64)
    rejects(
      () => validateItems([{ icon: 'star', value: `${AT_LIMIT}3` }]),
      'value for "star" must be at most 64 characters'
    )
    // sixty-four is the limit, not past it
    assert.equal(validateItems([{ icon: 'star', value: AT_LIMIT }]).length, 1)
    // an item with no icon is named by its own value when it is too long
    rejects(
      () => validateItems([{ value: `${AT_LIMIT}3` }]),
      `value for "${AT_LIMIT}3" must be at most 64 characters`
    )
  })

  test('counts a value in code units, which emoji spend several of', () => {
    // 🖥️ is a surrogate pair plus a variation selector: three each, so
    // twenty-one of them reach the limit and twenty-two pass it
    const MONITOR = '🖥️'
    assert.equal(MONITOR.length, 3)
    assert.equal(validateItems([{ value: MONITOR.repeat(21) }]).length, 1)
    rejects(
      () => validateItems([{ value: MONITOR.repeat(22) }]),
      'must be at most 64 characters'
    )
  })
})

describe('validateStyle', () => {
  test('passes a valid style through, stripping unknown keys', () => {
    assert.deepEqual(validateStyle({}), {})
    assert.deepEqual(
      validateStyle({ color: 'fff', height: 40, radius: 6, bold: true }),
      { color: 'fff', height: 40, radius: 6, bold: true }
    )
    assert.deepEqual(validateStyle({ color: 'fff', repo: 'a/b' }), {
      color: 'fff',
    })
  })

  test('drops a stray leading # from a color', () => {
    assert.deepEqual(validateStyle({ color: '#fff' }), { color: 'fff' })
    assert.deepEqual(validateStyle({ iconColor: '#2f363d' }), {
      iconColor: '2f363d',
    })
  })

  test('rejects a color that is not 3- or 6-digit hex', () => {
    const HEX_MESSAGE = "must be a 3- or 6-digit hex color without '#'"
    // only the background can be dropped, so only its message offers the keyword
    const MESSAGES = {
      color: `${HEX_MESSAGE}, or 'none'`,
      iconColor: HEX_MESSAGE,
      textColor: HEX_MESSAGE,
    }
    for (const [key, message] of objectEntries(MESSAGES)) {
      rejects(() => validateStyle({ [key]: 'xyz' }), `${key} ${message}`)
      // a color is written into an attribute, so one that could close it is
      // refused rather than drawn
      rejects(
        () => validateStyle({ [key]: '"/><script>alert(1)</script>' }),
        `${key} ${message}`
      )
    }
    // only one leading # is dropped, and only at the front
    for (const color of [
      '##fff', // a second # is left behind, and is not hex
      'fff#', // a trailing # is not at the front
    ]) {
      rejects(() => validateStyle({ color }), `color ${MESSAGES.color}`, color)
    }
  })

  test("takes 'none' as a background, and only as a background", () => {
    assert.deepEqual(validateStyle({ color: 'none' }), { color: 'none' })
    // matched exactly, because the renderer compares the value against
    // TRANSPARENT rather than normalising it first
    rejects(
      () => validateStyle({ color: 'NONE' }),
      "color must be a 3- or 6-digit hex color without '#', or 'none'"
    )
    // icons and text are drawn with a fill, which has no element to omit
    rejects(
      () => validateStyle({ iconColor: 'none' }),
      "iconColor must be a 3- or 6-digit hex color without '#'"
    )
  })

  test('leaves the case of hex alone', () => {
    // case-folding here would move bytes the committed fixtures pin
    assert.deepEqual(validateStyle({ color: 'ABCdef' }), { color: 'ABCdef' })
  })

  test('rejects a number outside its range, NaN included', () => {
    const HEIGHT_MESSAGE = 'height must be a number between 12 and 64'
    for (const height of [
      11, // one under the floor
      65, // one over the ceiling
      Number.NaN, // the reading of text that is not a number
      '20', // a number still in its text, which only the query parser converts
    ]) {
      rejects(() => validateStyle({ height }), HEIGHT_MESSAGE, String(height))
    }
    // the bounds themselves are allowed
    for (const height of [12, 64]) {
      assert.deepEqual(validateStyle({ height }), { height }, String(height))
    }
    rejects(
      () => validateStyle({ radius: 33 }),
      'radius must be a number between 0 and 32'
    )
    // above 1 an icon would be cut off by the badge's own edges
    rejects(
      () => validateStyle({ iconScale: 1.5 }),
      'iconScale must be a number between 0.25 and 1'
    )
  })

  test('rejects padding that leaves the contents no room', () => {
    // each field is checked alone first, so this is the one rule that needs
    // both: half the box on each side would scale the contents to nothing
    rejects(
      () => validateStyle({ padY: 10, height: 20 }),
      'padY must be under half of height (10)'
    )
    // the same rule against the default height
    rejects(
      () => validateStyle({ padY: 10 }),
      'padY must be under half of height (10)'
    )
    // just inside is allowed, and so is none at all
    assert.deepEqual(validateStyle({ padY: 9, height: 20 }), {
      padY: 9,
      height: 20,
    })
    assert.deepEqual(validateStyle({ padY: 0 }), { padY: 0 })
  })

  test('rejects an iconSide or a font it does not have', () => {
    rejects(
      () => validateStyle({ iconSide: 'top' }),
      'iconSide must be left or right'
    )
    // a face the tables do not cover would be measured against the wrong
    // metrics, leaving the text wider or narrower than the pill drawn for it
    for (const font of [
      'helvetica', // a family with no table
      'Arial', // one that has a table, in the wrong case
      '', // none at all
    ]) {
      rejects(
        () => validateStyle({ font }),
        'font must be one of verdana, arial, times, courier',
        font
      )
    }
  })

  test('rejects a flag that is not a boolean', () => {
    rejects(() => validateStyle({ bold: 'true' }), 'bold must be true or false')
  })

  test('takes one weight, refusing bold and semibold together', () => {
    // a flag left false asks for no weight, so it is dropped rather than
    // handed on beside the one that is set
    assert.deepEqual(validateStyle({ semibold: true, bold: false }), {
      semibold: true,
    })
    assert.deepEqual(validateStyle({ bold: false, semibold: false }), {})
    rejects(
      () => validateStyle({ bold: true, semibold: true }),
      'bold and semibold cannot both be true'
    )
  })

  test('refuses text its box would cut off', () => {
    assert.deepEqual(
      validateStyle({ height: 30, padY: 0, font: 'arial', fontSize: 24 }),
      { height: 30, padY: 0, font: 'arial', fontSize: 24 }
    )
    // what fits depends on the face as well as the box, so the message names
    // both rather than quoting one number for all of them
    rejects(
      () => validateStyle({ height: 20, padY: 0, font: 'arial', fontSize: 18 }),
      'fontSize must be at most 16.77 for arial in this box — raise height, or lower padY'
    )
    rejects(
      () => validateStyle({ height: 20, padY: 0, fontSize: 18 }),
      'fontSize must be at most 15.84 for verdana in this box — raise height, or lower padY'
    )
    // a semibold outline reaches past the ink, so it leaves less room
    rejects(
      () =>
        validateStyle({ height: 20, padY: 0, fontSize: 18, semibold: true }),
      'fontSize must be at most 15.48 for verdana in this box — raise height, or lower padY'
    )
  })

  test('lets letterSpacing tighten text only so far as its size allows', () => {
    // a tenth of the size the box sets, 11px by default
    assert.deepEqual(validateStyle({ letterSpacing: -1.1 }), {
      letterSpacing: -1.1,
    })
    rejects(
      () => validateStyle({ letterSpacing: -1.2 }),
      'letterSpacing must be at least -1.1 at this font size, or letters overlap'
    )
    // larger text can be pulled tighter before its letters meet
    assert.deepEqual(
      validateStyle({
        height: 30,
        padY: 0,
        font: 'arial',
        fontSize: 24,
        letterSpacing: -2.4,
      }),
      { height: 30, padY: 0, font: 'arial', fontSize: 24, letterSpacing: -2.4 }
    )
    rejects(
      () => validateStyle({ letterSpacing: 11 }),
      'letterSpacing must be a number between -6.4 and 10'
    )
  })
})

describe('validateBadgeOptions', () => {
  test('checks the items and the style together', () => {
    assert.deepEqual(
      validateBadgeOptions({ items: [{ icon: 'star' }], color: '#fff' }),
      { items: [{ icon: 'star' }], color: 'fff' }
    )
    rejects(() => validateBadgeOptions({ items: [] }), 'at least one item')
    rejects(
      () => validateBadgeOptions({ items: [{ icon: 'star' }], height: 99 }),
      'height must be a number between 12 and 64'
    )
  })
})
