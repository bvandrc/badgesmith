import assert from 'node:assert/strict'
import { describe, test } from 'node:test'

import { BadRequestError } from '../../http.ts'
import { GITHUB_PROVIDER } from '../github.ts'

describe('GITHUB_PROVIDER', () => {
  const resolve = (query: string) =>
    GITHUB_PROVIDER.resolve(new URLSearchParams(query), {})

  test('rejects a repo that is not owner/name, before reaching the API', async () => {
    for (const query of [
      // no repo at all
      '',
      // present but empty
      'repo=',
      // an owner with no name
      'repo=bvandrc',
      // a path deeper than owner/name
      'repo=a/b/c',
      // a character no owner or repo name can hold
      'repo=a b/c',
    ]) {
      // substring, so rewording the example in the message does not break this
      await assert.rejects(
        () => resolve(query),
        (error: unknown) =>
          error instanceof BadRequestError &&
          error.message.includes('repo is required'),
        `should reject "${query}"`
      )
    }
  })
})
