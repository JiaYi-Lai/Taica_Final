import { test, expect } from 'vitest'
import { initial, resolve, ending, Invalid, type Action } from '../shared/rules'
test('固定骰 15 完整救援與鐘機路線', () => {
  let s = initial()
  const path: Action[] = [
    { intent: 'rescue' },
    { intent: 'move', target: '碼頭' },
    { intent: 'persuade' },
    { intent: 'move', target: '鐘塔' },
    { intent: 'stop' },
  ]
  for (const a of path) s = resolve(s, a, a.intent, () => 15).nextState
  expect(ending(s)).toBe('黎明渡船')
  expect(s.turn).toBe(5)
  expect(() => resolve(s, path[0], '登船')).toThrow(Invalid)
})
test('加成邊界與繃帶', () => {
  const s = initial()
  const run = (n: number) =>
    resolve(s, { intent: 'rescue' }, '救人', () => n).nextState
  expect(run(8).flags).toContain('rescued')
  expect(run(7).hp).toBe(5)
  expect(s.hp).toBe(6)
  const heal = { intent: 'heal' } as const
  expect(() => resolve(s, heal, '包紮')).toThrow()
  const healed = resolve(run(7), heal, '包紮').nextState
  expect(healed.hp).toBe(6)
  expect(healed.items).toEqual(['提燈'])
  expect(() => resolve({ ...healed, hp: 3 }, heal, '包紮')).toThrow()
})
test('第十輪優先序與重複鑰匙', () => {
  const key = { intent: 'persuade' } as const
  const s = resolve(initial(), key, '拿鑰匙', () => 15).nextState
  expect(() => resolve(s, key, '拿鑰匙')).toThrow()
  expect(ending({ ...s, turn: 10 })).toBe('潮水抵達')
  const r = resolve(
    { ...s, location: '鐘塔', turn: 9 },
    { intent: 'stop' },
    '停鐘',
  )
  expect(r.ending).toBe('無聲的港口')
  expect(ending({ ...r.nextState, hp: 0 })).toBe('沉入霧中')
})
