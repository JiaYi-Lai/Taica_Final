import { discovery } from './secrets'
import { advance, finale } from './journey'
import { inVoyage, scene } from './voyage'
export const roles = ['巡夜人', '說書人', '修鐘師'] as const
export const skills = ['體能', '交涉', '觀察'] as const
export const places = ['碼頭', '渡船', '鐘塔'] as const
export const intents = [
  'move',
  'rescue',
  'persuade',
  'inspect',
  'signal',
  'heal',
  'stop',
  'other',
  'invalid',
] as const
export type Place = (typeof places)[number]
export type Skill = (typeof skills)[number]
export type Intent = (typeof intents)[number]
export type Action = {
  index?: number
  reason?: string
  explore?: boolean
  assist?: 'rescue' | 'inspect' | 'persuade'
  intent: Intent
  target?: Place
  skill?: Skill
  look?: boolean
}
export const clues = {
  rescued: '孩子已獲救',
  hasKey: '守鐘人交出鑰匙',
  foundLatch: '塔門藏有暗扣',
  survivorConfirmed: '船上有人',
  stopped: '鐘機已解除',
}
export type Flag = keyof typeof clues
export type State = {
  voyage?: {
    step: number
    marks: string[]
    secret?: import('./secrets').Secret
  }
  name: string
  role: (typeof roles)[number]
  hp: number
  turn: number
  location: Place
  items: string[]
  flags: Flag[]
  history: string[]
  events: string[]
}
export function initial(long = false): State {
  return {
    ...(long ? { voyage: { step: -1, marks: [] } } : {}),
    name: '無名',
    role: '巡夜人',
    hp: 6,
    turn: 0,
    location: '碼頭',
    items: ['提燈', '繃帶'],
    flags: [],
    history: [],
    events: [],
  }
}
export const bonus = (s: State, k: Skill) =>
  roles.indexOf(s.role) === skills.indexOf(k) ? 3 : 0
export function ending(
  s: State,
):
  | '沉入霧中'
  | '黎明渡船'
  | '無聲的港口'
  | '潮水抵達'
  | ReturnType<typeof finale> {
  if (s.hp <= 0) return '沉入霧中'
  if (s.voyage) return finale(s)
  if (s.flags.includes('stopped'))
    return s.flags.includes('rescued') ? '黎明渡船' : '無聲的港口'
  return s.turn >= 10 ? '潮水抵達' : null
}
export class Invalid extends Error {}
const fixed = {
  rescue: '體能',
  persuade: '交涉',
  inspect: '觀察',
  signal: '觀察',
} as const
export const threshold = 11
export function skillFor(action: Action): Skill | null {
  if (action.intent === 'other')
    return action.look ? null : (action.skill ?? '觀察')
  return Object.hasOwn(fixed, action.intent)
    ? fixed[action.intent as keyof typeof fixed]
    : null
}
const gains = {
  rescue: 'rescued',
  persuade: 'hasKey',
  inspect: 'foundLatch',
  signal: 'survivorConfirmed',
} as const
export const aids = {
  rescue: '艙門已鬆動',
  persuade: '守鐘人動搖',
  inspect: '露出的鎖舌',
}
export function resolve(
  state: State,
  a: Action,
  raw: string,
  roll = () => 1 + Math.floor(Math.random() * 20),
) {
  const text = raw
  if (ending(state)) throw new Invalid('冒險已結束。')
  const s = structuredClone(state)
  const has = (flag: Flag) => s.flags.includes(flag)
  const changes: string[] = []
  const move = (to: Place) => {
    if (to === s.location) throw new Invalid('你已在' + to + '。')
    s.location = to
    changes.push('抵達' + to)
  }
  const id = a.intent
  if (
    inVoyage(state) &&
    id !== 'heal' &&
    !(
      id === 'other' &&
      (a.explore
        ? discovery(state)
        : Number.isInteger(a.index) &&
          a.index! >= 0 &&
          a.index! < scene(state).length - 3)
    )
  )
    throw new Invalid('請選擇符合眼前情境的行動。')
  const skill = skillFor(a)
  let gain: Flag | undefined
  switch (id) {
    case 'move':
      if (!a.target) throw new Invalid('請指定碼頭、渡船或鐘塔。')
      move(a.target)
      break
    case 'heal':
      if (!s.items.includes('繃帶') || s.hp === 6)
        throw new Invalid('沒有可用的繃帶，或生命已滿。')
      changes.push('消耗繃帶', 'HP +' + Math.min(2, 6 - s.hp))
      s.items = s.items.filter((i) => i !== '繃帶')
      s.hp = Math.min(6, s.hp + 2)
      break
    case 'stop':
      if (s.location !== '鐘塔') throw new Invalid('請先前往鐘塔。')
      if (!has('hasKey') && !has('foundLatch'))
        throw new Invalid('塔門深鎖。向守鐘人索取鑰匙，或調查塔門暗扣。')
      gain = 'stopped'
      break
    case 'other':
      if (
        a.assist &&
        s.voyage?.step === -1 &&
        s.voyage.marks.includes(aids[a.assist])
      ) {
        gain = gains[a.assist]
        if (has(gain)) throw new Invalid('此事已經完成。')
      }
      break
    case 'invalid':
      throw new Invalid('請選擇當前可用的行動。')
    default: {
      gain = gains[id]
      if (has(gain) || (id === 'signal' && has('rescued')))
        throw new Invalid('此事已確認，試試別的行動。')
      const required =
        id === 'rescue'
          ? '渡船'
          : id === 'inspect'
            ? '鐘塔'
            : id === 'persuade'
              ? '碼頭'
              : null
      if (required && s.location !== required) {
        if (!s.turn) move(required)
        else throw new Invalid('請先前往' + required + '。')
      }
      if (id === 'signal' && s.location === '鐘塔')
        throw new Invalid('這裡看不見船艙，請返回碼頭或渡船。')
    }
  }
  const die = skill ? roll() : null
  const modifier = skill ? bonus(s, skill) : null
  const success = die === null || die + (modifier ?? 0) >= threshold
  if (!success) {
    s.hp--
    changes.push('HP −1')
    if (
      s.voyage?.step === -1 &&
      (id === 'rescue' || id === 'inspect' || id === 'persuade') &&
      !s.voyage.marks.includes(aids[id])
    ) {
      s.voyage.marks.push(aids[id])
      changes.push(aids[id])
    }
  } else if (gain) {
    s.flags.push(gain)
    if (gain === 'hasKey') s.items.push('鐘塔鑰匙')
    changes.push(clues[gain])
  }
  const outcome = s.voyage ? advance(s, a, success, changes) : ''
  s.turn++
  const event =
    '第' +
    s.turn +
    '輪・' +
    text +
    '（' +
    (success ? '成功' : '失敗') +
    '）' +
    changes.join('、')
  s.history = [...s.history, event].slice(-3)
  s.events = [...s.events, event].slice(-10)
  return {
    outcome,
    nextState: s,
    resolution: {
      skill,
      die,
      bonus: modifier,
      threshold: skill ? threshold : null,
      success,
      changes,
    },
    ending: ending(s),
  }
}
export type Result = ReturnType<typeof resolve>
export type Reply = Result & {
  story: string
  choices: string[]
}
