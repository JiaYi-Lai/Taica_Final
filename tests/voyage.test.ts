import { test, expect } from 'vitest'
import { initial, ending, type State } from '../shared/rules'
import { pool, play } from '../shared/story'
import { scene } from '../shared/voyage'

test('開局三種失敗都會解鎖免擲骰替代行動', () => {
  for (const label of ['調查鐘塔', '登船搜救', '質問守鐘人']) {
    const r = play(initial(true), label, () => 1)
    const next = play(r.nextState, r.choices[0], () => {
      throw Error('不可重擲')
    })
    expect(next.resolution.die).toBeNull()
    expect(next.nextState.flags).toHaveLength(1)
    expect(next.nextState.turn).toBe(2)
  }
})
function begin() {
  const s = play(initial(true), '調查鐘塔', () => 15).nextState
  return play(s, '解除鐘機').nextState
}
function voyage(actions: number[], start = begin(), roll = 15) {
  let state = start
  const scenes = new Set<string>()
  while (!ending(state)) {
    const i = state.voyage!.step
    const [title] = scene(state)
    expect(scenes.has(title)).toBe(false)
    scenes.add(title)
    const options = Object.keys(pool(state))
    expect(options.length).toBeGreaterThanOrEqual(3)
    const results = options.map((label) => play(state, label, () => roll))
    for (const result of results) {
      expect(result.nextState.turn, title).toBe(state.turn + 1)
      expect(result.choices).toEqual(Object.keys(pool(result.nextState)))
      expect(result.story).not.toContain('undefined')
    }
    state = results[actions[i] ?? 0].nextState
    if (state.turn > 30) throw Error('超出回合上限')
  }
  return { state, scenes, end: ending(state) }
}
test('三條調查路線都有五幕獨有內容，最短 25 輪', () => {
  const runs = [0, 1, 2].map((path) => voyage([0, path]))
  for (const { state, scenes } of runs) {
    expect(scenes.size).toBe(23)
    expect(state.turn).toBe(25)
    expect(state.events).toHaveLength(10)
  }
  expect(new Set(runs.flatMap((r) => [...r.scenes])).size).toBe(33)
})
test('六輪未停鐘仍能進舊城，包紮後第 30 輪收束', () => {
  let s = initial(true)
  const texts = new Set<string>()
  for (const label of [
    '登船搜救',
    '查看周圍環境',
    '返回碼頭',
    '查看周圍環境',
    '前往鐘塔',
    '查看周圍環境',
  ]) {
    const r = play(s, label, () => 1)
    texts.add(r.story)
    s = r.nextState
  }
  expect(texts.size).toBe(6)
  expect(s.voyage?.step).toBe(0)
  s = play(s, '使用繃帶').nextState
  expect(voyage([], s).state.turn).toBe(30)
})
test('所有長篇終局均可從開場抵達', () => {
  const ends = new Set<string | null>()
  const route = (steps: Record<number, number>, start?: State) => {
    const actions: number[] = []
    for (const [i, n] of Object.entries(steps)) actions[+i] = n
    ends.add(voyage(actions, start).end)
  }
  let flood = initial(true)
  for (let i = 0; i < 6; i++) flood = play(flood, '查看周圍環境').nextState
  route({})
  route({ 12: 0, 15: 2, 20: 1 }, flood)
  route({ 20: 1, 22: 1 })
  route({ 17: 2, 12: 2, 22: 1 })
  route({ 21: 2, 22: 2 })
  route({ 22: 2 })
  route({ 21: 1, 22: 2 })
  expect(ends).toEqual(
    new Set([
      '守燈人的清晨',
      '屋頂上的港口',
      '十二人的歸途',
      '霧裡的渡船人',
      '第十四聲',
      '下一任守鐘人',
      '沒有明天的車票',
    ]),
  )
})
test('失敗推進分支，顯示失敗後果，同一場景不重擲', () => {
  const s = begin()
  const r = play(s, '用燈烘乾信封', () => 1)
  expect(r.nextState.hp).toBe(5)
  expect(r.story).toContain('信紙焦了')
  expect(r.nextState.voyage?.step).toBe(1)
  expect(r.choices).toContain('去戲院找船長')
})
test('道具解鎖救援，錯過老杜便不能取得繩索', () => {
  let s = begin()
  const take = (i: number) =>
    (s = play(s, Object.keys(pool(s))[i], () => 16).nextState)
  take(0)
  take(0)
  const fork = s
  take(1)
  expect(Object.values(pool(s))[3].reason).toBe('老杜同行')
  take(3)
  expect(s.items).toContain('救生索')
  take(0)
  take(0)
  take(1)
  take(3)
  expect(s.flags).toContain('rescued')
  s = fork
  take(2)
  expect(Object.keys(pool(s))).toHaveLength(3)
})
test('持鑰匙仍可選擇候船室，阿梨的戒心會關閉作證選項', () => {
  const s = begin()
  s.items.push('總鑰匙')
  s.voyage!.marks.push('總鑰匙', '阿梨同行', '阿梨的信任')
  s.voyage!.step = 8
  const next = play(s, '混進候船的人群').nextState
  expect(scene(next)[1]).toBe('候船室')
  const hearing = play(next, '陪她吃完冷飯').nextState
  expect(Object.keys(pool(hearing))).toContain('請阿梨重現艙門兩邊的對話')
  hearing.voyage!.marks.push('阿梨的戒心')
  expect(Object.keys(pool(hearing))).not.toContain('請阿梨重現艙門兩邊的對話')
})
test('從第一幕走訪不同選項組合，特殊行動可達且沒有死路', () => {
  let seed = 735
  function index(count: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * count)
  }
  const specials = new Set<string>()
  for (let i = 0; i < 320; i++) {
    let s = initial(true)
    while (!ending(s)) {
      if (s.turn >= 42) throw new Error('超出旅程上限')
      const options = Object.entries(pool(s))
      const extra = options.filter(([, a]) => a.reason && a.index !== undefined)
      const discoveries = options.filter(([, a]) => a.explore)
      const candidates =
        discoveries.length && index(2)
          ? discoveries
          : extra.length && index(2)
            ? extra
            : options
      const [label, action] = candidates[index(candidates.length)]
      if (action.reason && action.index !== undefined) specials.add(label)
      const reply = play(s, label, () => index(20) + 1)
      if (!reply.story || reply.story.includes('undefined'))
        throw new Error(label)
      s = reply.nextState
    }
  }
  expect(specials.size, [...specials].join('、')).toBe(23)
}, 15000)
