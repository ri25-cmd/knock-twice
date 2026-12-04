import { describe, it } from 'vitest'
import * as fc from 'fast-check'

describe('example property test', () => {
  it('string concatenation length', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (a, b) => {
        return (a + b).length === a.length + b.length
      }),
    )
  })
})
