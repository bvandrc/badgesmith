import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { getIcon, hasIcon } from '../icons.ts'

describe('hasIcon', () => {
  test('answers for octicons and the listed brand marks alike', () => {
    for (const slug of [
      // a square octicon
      'star',
      // the octicons the github provider draws
      'git-commit',
      'git-pull-request',
      // a wide octicon, at 49x16
      'logo-github',
    ]) {
      assert.ok(hasIcon(slug), slug)
    }
    for (const slug of [
      // a language
      'typescript',
      // a framework
      'react',
      // one whose slug runs two words together
      'cloudflareworkers',
    ]) {
      assert.ok(hasIcon(slug), slug)
    }
    // and nothing beyond the list, so the registry stays the size it is
    assert.equal(hasIcon('mcdonalds'), false)
  })
})

describe('getIcon', () => {
  test('leaves a shared slug to the octicon', () => {
    // simple-icons has a Ruby mark on a 24x24 square and octicons a gem on a
    // 16x16 one. They share one namespace, and the octicon is the name callers
    // have always had, so it keeps it.
    const { width, height } = getIcon('ruby')
    assert.deepEqual(
      { width, height },
      { width: 16, height: 16 },
      'a brand mark took a slug an octicon already answered to'
    )
  })

  test('throws for a slug no icon goes by', () => {
    assert.throws(() => getIcon('nope'), /unknown icon: nope/)
  })
})
