import { test, expect } from 'vitest'
import { initial, type State } from '../shared/rules'
import { parse, play } from '../shared/story'
function run(path: string[], die = 15) {
  let s = initial()
  return path
    .map((t) => {
      const r = play(s, t, () => die)
      s = r.nextState
      expect(new Set(r.choices).size).toBe(r.choices.length)
      r.choices.forEach((c) => expect(() => play(s, c)).not.toThrow())
      return r
    })
    .at(-1)!
}
test('固定劇本四結局', () => {
  expect(
    run(['登船搜救', '返回碼頭', '說服守鐘人交出鑰匙', '前往鐘塔', '解除鐘機'])
      .ending,
  ).toBe('黎明渡船')
  expect(run(['調查鐘塔', '解除鐘機']).ending).toBe('無聲的港口')
  expect(run(Array(10).fill('查看周圍環境')).ending).toBe('潮水抵達')
  expect(
    run(['登船搜救', ...Array(5).fill('搜救船艙裡的孩子')], 1).ending,
  ).toBe('沉入霧中')
})

test('只能使用本幕的選項，不能偽造道具或跳關', () => {
  for (const label of [
    '拿燈閃兩下',
    '解除鐘機',
    '使用繃帶',
    'constructor',
    '__proto__',
    '',
  ])
    expect(() => play(initial(), label)).toThrow()
  expect(parse(initial(), '用提燈打暗號').intent).toBe('signal')
})
