import { describe, expect, it } from 'vitest'
import type { CharacterKey } from '@shared/types'
import { orderCompareKeys } from '@shared/compareOrder'

const k = (name: string): CharacterKey => ({ region: 'eu', realm: 'draenor', name })
const id = (name: string): string => `eu/draenor/${name}`

describe('orderCompareKeys', () => {
  it('sorts solo players best score first, unscored keep add order at the end', () => {
    const keys = [k('low'), k('none1'), k('high'), k('none2')]
    const out = orderCompareKeys(keys, {}, { [id('low')]: 40, [id('high')]: 90 })
    expect(out.map((x) => x.name)).toEqual(['high', 'low', 'none1', 'none2'])
  })

  it('keeps stack members adjacent and ranks the stack by its average', () => {
    // stack avg = (80+40)/2 = 60 → between solo 90 and solo 50
    const keys = [k('solo50'), k('stackhi'), k('solo90'), k('stacklo')]
    const stacks = { [id('stackhi')]: 1, [id('stacklo')]: 1 }
    const out = orderCompareKeys(keys, stacks, {
      [id('solo50')]: 50,
      [id('solo90')]: 90,
      [id('stackhi')]: 80,
      [id('stacklo')]: 40
    })
    expect(out.map((x) => x.name)).toEqual(['solo90', 'stackhi', 'stacklo', 'solo50'])
  })

  it('sorts members within a stack by their own score', () => {
    const keys = [k('a'), k('b'), k('c')]
    const stacks = { [id('a')]: 1, [id('b')]: 1, [id('c')]: 1 }
    const out = orderCompareKeys(keys, stacks, { [id('a')]: 10, [id('b')]: 99, [id('c')]: 50 })
    expect(out.map((x) => x.name)).toEqual(['b', 'c', 'a'])
  })

  it('a stack with only unscored members sorts by add order among unscored', () => {
    const keys = [k('scored'), k('s1'), k('s2'), k('solo')]
    const stacks = { [id('s1')]: 1, [id('s2')]: 1 }
    const out = orderCompareKeys(keys, stacks, { [id('scored')]: 70 })
    expect(out.map((x) => x.name)).toEqual(['scored', 's1', 's2', 'solo'])
  })

  it('partially scored stack averages over scored members only', () => {
    // stack: 90 + unscored → avg 90, beats solo 80
    const keys = [k('solo80'), k('s1'), k('s2')]
    const stacks = { [id('s1')]: 1, [id('s2')]: 1 }
    const out = orderCompareKeys(keys, stacks, { [id('solo80')]: 80, [id('s1')]: 90 })
    expect(out.map((x) => x.name)).toEqual(['s1', 's2', 'solo80'])
  })
})
