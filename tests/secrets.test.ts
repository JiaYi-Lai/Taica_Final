import { test, expect } from 'vitest'
import { initial, ending, type State } from '../shared/rules'
import { play, pool } from '../shared/story'
import { discovery, interlude, hiddenEnd } from '../shared/secrets'
import { scene } from '../shared/voyage'

function take(s: State, choice: string | number, die = 16) {
  const text =
    typeof choice === 'number' ? Object.keys(pool(s))[choice] : choice
  const result = play(s, text, () => die)
  expect(result.story).not.toContain('undefined')
  expect(result.nextState.turn).toBe(s.turn + 1)
  expect(result.choices).toEqual(Object.keys(pool(result.nextState)))
  return result.nextState
}
function path(s: State, steps: (number | string)[]) {
  for (const step of steps) s = take(s, step)
  return s
}
function station(route: number, slow = false) {
  const start = slow
    ? path(initial(true), Array(6).fill('查看周圍環境'))
    : path(initial(true), ['調查鐘塔', '解除鐘機'])
  const acts = [0, route, route === 1 ? 2 : 0, 0, route === 2 ? 2 : 0, 0, 1]
  const s = path(start, acts)
  expect(s.voyage?.step).toBe(7)
  return s
}
test.each([
  [0, '打開郵箱', '不曾寄出的春天'],
  [1, '查看戲票', '父親的最後一排'],
  [2, '接電話', '明天請勿來電'],
] as const)('調查線 %i 有獨立的提前結局', (route, trigger, title) => {
  const s = station(route)
  const entry = take(s, discovery(s)!.label)
  expect(interlude(entry)?.beat).toBe(0)
  const end = path(entry, [0, route === 2 ? 1 : 0, 0])
  expect(hiddenEnd(end)).toBe(title)
  expect(ending(end)).toBe(title)
  expect(end.turn).toBe(13)
  expect(() => take(end, '查看周圍環境')).toThrow()
})
test('可忽略異常，錯過後不會強制回頭', () => {
  const s = station(0)
  expect(discovery(s)).toBeDefined()
  const n = take(s, 1)
  expect(discovery(n)).toBeUndefined()
  expect(n.voyage?.secret).toBeUndefined()
  expect(() => take(n, '打開郵箱')).toThrow()
})
test('解錯頻率會改變選項，錯誤代碼不能直接跳結局', () => {
  const s = path(station(2), [discovery(station(2))!.label, 1])
  const wrong = take(s, '轉到 0713')
  expect(scene(wrong)[0]).toBe('最後十秒')
  expect(Object.keys(pool(wrong))[0]).not.toContain('結局')
  expect(hiddenEnd(take(wrong, 0))).toBeNull()
  expect(() => take(s, '9999')).toThrow()
})
function zero(slow = false) {
  let s = station(0, slow)
  s = path(s, [discovery(s)!.label, 1, 1, 1])
  expect(interlude(s)).toBeUndefined()
  expect(discovery(s)).toBeUndefined()
  expect(s.voyage?.step).toBe(7)
  s = path(s, [1, 1, 0, 0, 1, 0, 1, 0, 0, 1])
  expect(discovery(s)?.path).toBe('zero')
  return take(s, discovery(s)!.label)
}
test.each([
  [0, 0, '第十三張椅子'],
  [1, 0, '借來的名字'],
  [0, 1, '海上無人署名'],
] as const)('零號航線節拍 %i 出口 %i 通往 %s', (bells, exit, title) => {
  const s = path(zero(), [0, 0, 0, 1, bells, 0, exit])
  expect(ending(s)).toBe(title)
  expect(s.turn).toBe(31)
})
test('兩次插曲、包紮、回到主線，共 42 輪', () => {
  let s = zero(true)
  s = take(s, 2, 1)
  expect(s.hp).toBe(5)
  s = path(s, ['使用繃帶', 0, 0, 1, 0, 0, 2])
  expect(discovery(s)).toBeUndefined()
  expect(s.voyage?.marks).toContain('小滿同行')
  expect(s.voyage?.step).toBe(17)
  s = path(s, [0, 0, 0, 0, 0, 1])
  expect(ending(s)).toBe('十二人的歸途')
  expect(s.turn).toBe(42)
})
