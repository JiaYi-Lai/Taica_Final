// @vitest-environment jsdom
import { beforeEach, afterEach, test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
const el = (id: string) => document.getElementById(id)!

function mockRoll() {
  const dialog = el('roll') as HTMLDialogElement
  dialog.showModal = () => {
    dialog.open = true
  }
  dialog.close = () => {
    dialog.open = false
  }
  let tick: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    tick = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  return { dialog, settle: () => tick(performance.now() + 1100) }
}
test('擲骰提示依職業更新，必成移動沒有提示', async () => {
  await import('../src/main')
  const hints = () =>
    Array.from(
      document.querySelectorAll('.choice .roll-hint'),
      (h) => h.textContent,
    )
  expect(hints()).toEqual([
    '擲骰 · 體能 +3 ≥ 11',
    '擲骰 · 交涉 +0 ≥ 11',
    '擲骰 · 觀察 +0 ≥ 11',
    '擲骰 · 觀察 +0 ≥ 11',
  ])
  const settings = el('settings') as HTMLDialogElement
  settings.close = vi.fn()
  ;(el('nickname') as HTMLSelectElement).value = '江遙'
  ;(el('profession') as HTMLSelectElement).selectedIndex = 1
  el('character').dispatchEvent(new Event('submit', { cancelable: true }))
  expect(el('name').textContent).toBe('江遙')
  expect(hints()[1]).toContain('交涉 +3')
  el('choices').querySelectorAll('button')[4].click()
  expect(
    el('choices').querySelectorAll('button')[1].querySelector('.roll-hint'),
  ).toBeNull()
  expect(el('turn').textContent).toBe('1 / 30')
})
test('D20 翻滾期間鎖定操作，停在實際骰點且只判定一次', async () => {
  await import('../src/main')
  const { dialog, settle } = mockRoll()
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0.35)
  const rescue = el('choices').querySelector('button')!
  rescue.click()
  rescue.click()
  expect(dialog.open && rescue.disabled).toBe(true)
  expect(el('turn').textContent).toBe('0 / 30')
  const face = el('die').querySelector('polygon')!
  const before = face.getAttribute('points')
  settle()
  expect(face.getAttribute('points')).not.toEqual(before)
  expect(el('die').querySelectorAll('polygon')).toHaveLength(20)
  expect(el('die').querySelector('text')!.textContent).toBe('8')
  expect(el('roll-score').textContent).toContain('8 + 3 = 11　成功')
  el('skip').click()
  await Promise.resolve()
  expect(el('result').textContent).toContain('8 + 3 = 11')
  expect(el('turn').textContent).toBe('1 / 30')
  expect(rng).toHaveBeenCalledTimes(1)
})
test('提燈暗號可略過擲骰動畫，保留判定', async () => {
  await import('../src/main')
  const { dialog } = mockRoll()
  el('choices').querySelectorAll('button')[3].click()
  expect(dialog.open).toBe(true)
  el('skip').click()
  await Promise.resolve()
  expect(dialog.open).toBe(false)
  expect(el('result').textContent).toContain('觀察判定')
})
beforeEach(() => {
  vi.resetModules()
  document.documentElement.innerHTML = readFileSync('index.html', 'utf8')
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }))
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('confirm', () => true)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
test('行動區只有選項，受傷後可選繃帶，包紮不換場景', async () => {
  let clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => (clock += 500))
  vi.spyOn(Math, 'random').mockReturnValue(0)
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }))
  await import('../src/main')
  expect(el('actions').querySelector('input,textarea,form')).toBeNull()
  const heal = () =>
    Array.from(el('choices').querySelectorAll('button')).find((b) =>
      b.textContent.includes('使用繃帶'),
    )
  expect(heal()).toBeUndefined()
  el('choices').querySelector('button')!.click()
  expect(el('hp').textContent).toBe('5 / 6')
  heal()!.click()
  expect(el('hp').textContent).toBe('6 / 6')
  expect(el('location').textContent).toBe('渡船')
  expect(heal()).toBeUndefined()
})
test('音樂和音效獨立控制，首次操作才啟動合成器', async () => {
  vi.useFakeTimers()
  try {
    const start = vi.fn(),
      gain = () => ({
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
        },
        connect: vi.fn(),
      })
    vi.stubGlobal(
      'AudioContext',
      class {
        currentTime = 0
        createGain = gain
        createOscillator() {
          return {
            frequency: { value: 0 },
            connect: (n: unknown) => n,
            start,
            stop: vi.fn(),
          }
        }
      },
    )
    await import('../src/main')
    expect(start).not.toHaveBeenCalled()
    el('music').click()
    expect(el('music').getAttribute('aria-pressed')).toBe('false')
    expect(start).not.toHaveBeenCalled()
    el('effects').click()
    el('choices').querySelectorAll('button')[4].click()
    expect(start).not.toHaveBeenCalled()
    el('music').click()
    expect(start).toHaveBeenCalled()
    start.mockClear()
    el('effects').click()
    expect(start).toHaveBeenCalledTimes(3)
  } finally {
    vi.useRealTimers()
  }
})
test('無網路仍可行動，重開不會套用舊動畫結果', async () => {
  const fetch = vi.fn(() => {
    throw Error('禁止網路')
  })
  vi.stubGlobal('fetch', fetch)
  await import('../src/main')
  const { dialog } = mockRoll()
  el('choices').querySelector('button')!.click()
  expect(dialog.open).toBe(true)
  document.querySelector<HTMLButtonElement>('.reset')!.click()
  await Promise.resolve()
  expect(el('turn').textContent).toBe('0 / 30')
  expect(fetch).not.toHaveBeenCalled()
})

test('離線從第一幕點進郵箱，追問不耗回合，完成隱藏結局', async () => {
  let clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => (clock += 500))
  vi.spyOn(Math, 'random').mockReturnValue(0.75)
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }))
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  await import('../src/main')
  function choose(i: number) {
    el('choices').querySelectorAll('button')[i].click()
  }
  for (const i of [2, 0, 0, 0, 0, 0, 0, 0, 1]) choose(i)
  expect(el('discovery').hidden).toBe(false)
  el('discovery').click()
  expect(el('conversation').hidden).toBe(false)
  el('conversation').querySelector('summary')!.click()
  expect(el('answer').textContent).toBeTruthy()
  expect(el('turn').textContent).toBe('第 10 輪')
  for (const i of [0, 0, 0]) choose(i)
  expect(el('ending').hidden).toBe(false)
  expect(document.body.textContent).toContain('不曾寄出的春天')
  expect(el('turn').textContent).toBe('第 13 輪')
  expect(fetch).not.toHaveBeenCalled()
})
