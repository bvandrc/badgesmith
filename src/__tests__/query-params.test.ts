import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { BadRequestError } from '../http.ts'
import { parseItems, parseStyle } from '../query-params.ts'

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
  message = `expected a BadRequestError containing: ${text}`
) =>
  assert.throws(
    fn,
    (error: unknown) =>
      error instanceof BadRequestError && error.message.includes(text),
    message
  )

describe('parseItems', () => {
  test('reads items', () => {
    assert.deepEqual(parseItems('star:12'), [{ icon: 'star', value: '12' }])
    assert.deepEqual(parseItems('git-commit:370,git-pull-request:264'), [
      { icon: 'git-commit', value: '370' },
      { icon: 'git-pull-request', value: '264' },
    ])
    // a value is free to contain anything but a colon
    assert.deepEqual(parseItems('tag:1.2M'), [{ icon: 'tag', value: '1.2M' }])
  })

  test('reads a value on its own, which draws without an icon', () => {
    assert.deepEqual(parseItems('repo'), [{ value: 'repo' }])
    // mixed with a pair, and not mistaken for an icon of the same name
    assert.deepEqual(parseItems('git-commit:370,star'), [
      { icon: 'git-commit', value: '370' },
      { value: 'star' },
    ])
  })

  test('items is required', () => {
    for (const raw of [
      null, // the param left out
      '', // the param given with nothing in it
    ]) {
      rejects(() => parseItems(raw), 'items is required', String(raw))
    }
  })

  test('reads an icon on its own, written with a trailing colon', () => {
    assert.deepEqual(parseItems('star:'), [{ icon: 'star', value: undefined }])
    // beside the other two forms, which still mean what they did
    assert.deepEqual(parseItems('star:1,repo,eye:2'), [
      { icon: 'star', value: '1' },
      { value: 'repo' },
      { icon: 'eye', value: '2' },
    ])
  })

  test('rejects a malformed item, including a stray second colon', () => {
    // a trailing colon is an icon on its own, so what is left is a leading
    // one and a second one
    for (const raw of [
      ':12', // a leading colon names no icon
      ':', // a colon alone names neither an icon nor a value
      'star:1:2', // a second colon names nothing
    ]) {
      rejects(
        () => parseItems(raw),
        `malformed item "${raw}" — expected icon:value, icon: alone, or value alone`,
        raw
      )
    }
  })

  test("reports what validateItems refuses as the caller's to fix", () => {
    // the limits themselves belong to validateItems, and are tested there
    rejects(() => parseItems('nope:1'), 'unknown icon "nope"')
  })
})

describe('parseStyle', () => {
  const parse = (query: string) => parseStyle(new URLSearchParams(query))

  test('reads the style params, stripping anything else', () => {
    assert.deepEqual(parse(''), {})
    assert.deepEqual(parse('color=fff&height=40&radius=6'), {
      color: 'fff',
      height: 40,
      radius: 6,
    })
    // a number may be negative, which only letterSpacing allows
    assert.deepEqual(parse('letterSpacing=-0.5'), { letterSpacing: -0.5 })
    // a route's own params are not the style schema's business
    assert.deepEqual(parse('items=star:1&repo=a/b&color=fff'), { color: 'fff' })
  })

  test("reports what validateStyle refuses as the caller's to fix", () => {
    // the limits themselves belong to validateStyle, and are tested there
    rejects(() => parse('padY=10'), 'padY must be under half of height (10)')
  })

  test('reads a flag, which the query carries as a word', () => {
    assert.deepEqual(
      parse('semibold=true&underline=false&strikethrough=true'),
      { semibold: true, underline: false, strikethrough: true }
    )
    for (const raw of [
      'underline', // there are no bare flags here, so a present-but-empty one is not true
      'underline=1', // only the words, not a number standing in for one
      'underline=yes', // nor another word for true
    ]) {
      rejects(() => parse(raw), 'underline must be true or false', raw)
    }
  })

  test('reads a number from its text, and refuses text that is not one', () => {
    assert.deepEqual(parse('height=12&iconScale=0.7'), {
      height: 12,
      iconScale: 0.7,
    })
    for (const raw of [
      'abc', // not a number at all, which reads as NaN
      '', // an empty param, which reads as 0 and so falls outside the range too
    ]) {
      rejects(
        () => parse(`height=${raw}`),
        'height must be a number between 12 and 64',
        raw
      )
    }
  })
})
