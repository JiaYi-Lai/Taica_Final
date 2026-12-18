import { soundtrack } from './audio'
import { relationships } from '../shared/unlocks'
import { landscape } from './landscape'
import './style.css'
import {
  bonus,
  clues,
  initial,
  Invalid,
  roles,
  skillFor,
  threshold,
  type Action,
  skills,
  type Reply,
} from '../shared/rules'
import { opening, play, pool } from '../shared/story'
import { animateRoll } from './dice'
import { chapter, chapters } from '../shared/journey'
import { inVoyage, scene, length } from '../shared/voyage'
import {
  conversation,
  discovery,
  hiddenEnd,
  interlude,
  names,
} from '../shared/secrets'

const icons: Record<string, string> = {
  die: 'M12 1 22 7v10l-10 6-10-6V7zM12 1 5 16h14L12 1M2 7l20 0M2 17l7-10m13 10L15 7M5 16l7 7 7-7',
  compass:
    'M12 1v4m0 14v4M1 12h4m14 0h4M12 3a9 9 0 1 1-.01 0M17 7l-3 7-7 3 3-7zM10 10l4 4',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  bag: 'M5 7h14l2 14H3zM9 8V6a3 3 0 0 1 6 0v2m-7 5h8',
  search: 'M10 3a7 7 0 1 1-.01 0M15 15l6 6',
  user: 'M12 3a4 4 0 1 1-.01 0M4 21v-2a8 6 0 0 1 16 0v2Z',
  pen: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  note: 'M9 18V5l11-3v13M9 18a3 3 0 1 1-3-3h3M20 15a3 3 0 1 1-3-3h3',
  speaker: 'M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  pin: 'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12ZM12 7a3 3 0 1 0 .01 0',
}
function icon(key: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', icons[key])
  for (const [attr, v] of Object.entries({
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.65',
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
    'aria-hidden': 'true',
  }))
    svg.setAttribute(attr, v)
  svg.append(path)
  return svg
}
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((el) => el.append(icon(el.dataset.icon!)))
const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
const write = (id: string, value: string) => (get(id).textContent = value)
const node = (tag: string, value: string) => {
  const el = document.createElement(tag)
  el.textContent = value
  return el
}
const sound = soundtrack()
for (const key of ['music', 'effects'] as const) {
  const b = get<HTMLButtonElement>(key)
  const label = b.getAttribute('aria-label')
  b.disabled = !window.AudioContext
  b.title = b.disabled ? '此瀏覽器不支援音訊' : '關閉' + label
  b.onclick = () => {
    const on = sound.toggle(key)
    b.setAttribute('aria-pressed', String(on))
    b.title = (on ? '關閉' : '開啟') + label
  }
}
get('question').onclick = () => {
  sound.start()
  sound.cue('talk')
}
const settings = get<HTMLDialogElement>('settings')
const nickname = get<HTMLSelectElement>('nickname')
const profession = get<HTMLSelectElement>('profession')
let state = initial(true),
  current: Reply | undefined,
  pending: AbortController | undefined
let lastAction = 0
landscape()
const journal = get<HTMLDetailsElement>('status')
document.addEventListener('click', (e) => {
  if (!journal.contains(e.target as Node)) journal.open = false
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') journal.open = false
})
function addRollHint(button: HTMLButtonElement, action: Action) {
  const skill = skillFor(action)
  if (!skill) return
  const hint = node('strong', '')
  hint.className = 'roll-hint'
  const modifier = bonus(state, skill)
  hint.append(icon('die'), `擲骰 · ${skill} +${modifier} ≥ ${threshold}`)
  hint.setAttribute(
    'aria-label',
    `需擲 D20，${skill}加 ${modifier}，總值達 ${threshold} 成功`,
  )
  button.append(hint)
}
function render() {
  const v = state.voyage
  const part = chapter(state)
  const here = inVoyage(state) && !current?.ending ? scene(state) : null
  const chat = current?.ending ? undefined : conversation(state)
  const talk = get<HTMLDetailsElement>('conversation')
  talk.open = false
  talk.hidden = !chat
  write('question', chat?.[0] ?? '')
  write('answer', chat?.[1] ?? '')
  const side = interlude(state)
  sound.setTheme(current?.ending ? (state.hp ? 5 : 4) : side ? 4 : part)
  const secretEnding = hiddenEnd(state)
  const trail = current?.ending ? undefined : discovery(state)
  const hotspot = get<HTMLButtonElement>('discovery')
  hotspot.hidden = !trail
  hotspot.replaceChildren(
    icon('search'),
    trail?.label ?? '',
    node('span', '追查 ›'),
  )
  hotspot.onclick = trail ? () => submitAction(trail.label) : null
  const max = v ? 30 + (v.secret ? (v.secret.path === 'zero' ? 12 : 4) : 0) : 10
  document.body.dataset.secret = side?.path ?? (secretEnding ? 'ending' : '')
  write(
    'chapter',
    secretEnding
      ? '隱藏結局　·　' + names[v!.secret!.path]
      : side
        ? '隱藏章節　·　' + names[side.path]
        : v
          ? '第' +
            '一二三四'[part] +
            '章　 ·　 ' +
            (part === 0 ? '潮起霧港' : chapters[part])
          : '短篇冒險　 /　 霧港篇',
  )
  write(
    'objective',
    side
      ? '留意對話中的線索。帶有「結局」標記的選項會在此結束旅程。'
      : v
        ? [
            '救人或停鐘，六輪後潮水將揭開舊城。',
            '追查十三年前的沉船，尋找倖存者與物證。',
            '查明誰下令封船，決定要保護誰。',
            '讓兩座鐘重新對時，決定霧港的命運。',
          ][part]
        : '在潮水淹沒霧港之前，找出鐘聲的秘密。',
  )
  write('mode', '遊玩說明')
  write(
    'about',
    '點選行動推進故事，展開菱形追問不耗回合。金色選項會標出解鎖它的經歷、物品或同伴。發現異常時可按「追查」，離開後可能就錯過了。',
  )
  write('identity', state.name + ' · ' + state.role)
  const route = v?.marks.find((m) => ['沉船線', '戲院線', '電臺線'].includes(m))
  document.body.dataset.view = current?.ending
    ? state.hp
      ? 'dawn'
      : 'lost'
    : part === 0
      ? state.location
      : part === 1
        ? (route ?? '舊城')
        : part === 2
          ? '聽證'
          : '夜航'
  write('name', state.name)
  write('role', state.role)
  get('edit').hidden = state.turn > 0
  write('hp', state.hp + ' / 6')
  write(
    'turn',
    v?.secret ? '第 ' + state.turn + ' 輪' : state.turn + ' / ' + max,
  )
  write(
    'compact',
    'HP ' + state.hp + '/6　回合 ' + state.turn + (v?.secret ? '' : '/' + max),
  )
  for (const [id, n, segments] of [
    ['health', state.hp, 6],
    ['progress', state.turn, max],
  ] as const) {
    get(id).replaceChildren(
      ...Array.from({ length: segments }, (_, i) => {
        const el = node('i', '')
        if (i < n) el.className = 'on'
        return el
      }),
    )
  }
  get('skills').replaceChildren(
    ...skills.map((k) =>
      node(bonus(state, k) ? 'b' : 'span', k + ' +' + bonus(state, k)),
    ),
  )
  const bonds = relationships(state)
  get('friends').hidden = !bonds.length
  write('bonds', bonds.join(' · '))
  get('items').replaceChildren(...state.items.map((i) => node('span', i)))
  write(
    'clues',
    [
      ...state.flags.map((f) => clues[f]),
      ...(v?.marks ?? []).filter(
        (m) => !state.items.includes(m) && !m.endsWith('同行'),
      ),
    ]
      .map((t) => '◇ ' + t)
      .join('\n') || '尚未取得線索',
  )
  const location = secretEnding
    ? names[v!.secret!.path]
    : (here?.[1] ?? (v?.step === length ? '黎明線' : state.location))
  get('location').replaceChildren(icon('pin'), location)
  const end = current?.ending
  write(
    'scene',
    end ||
      here?.[0] ||
      (!state.turn
        ? '霧中的回聲'
        : '第 ' +
          state.turn +
          ' 輪　' +
          (state.location === '碼頭'
            ? '岸邊的約定'
            : state.location === '渡船'
              ? '潮間的微光'
              : '鐘塔之下')),
  )
  write('story', current?.story ?? opening)
  const r = current?.resolution
  write(
    'result',
    r
      ? [
          r.skill
            ? r.skill +
              '判定　D20 擲出 ' +
              r.die +
              ' + ' +
              r.bonus +
              ' = ' +
              (r.die! + r.bonus!) +
              '（門檻 11）'
            : '無需擲骰',
          r.success ? '成功' : '失敗',
          ...r.changes,
        ].join(' · ')
      : '',
  )
  get('result').classList.toggle('fail', !!r && !r.success)
  get('ending').hidden = !end
  get('actions').hidden = !!end
  if (end) {
    const key = state.events.filter(
      (t) =>
        Object.values(clues).some((c) => t.includes(c)) ||
        t.includes('隱藏章節') ||
        t.includes('零號票根'),
    )
    const rescue = key.filter((t) => t.endsWith(clues.rescued))
    write(
      'recap',
      [
        ...new Set([
          state.events.at(-1)!,
          ...rescue,
          ...key.reverse(),
          ...state.events.slice().reverse(),
        ]),
      ]
        .slice(0, 2)
        .reverse()
        .join('\n'),
    )
    write(
      'final',
      [
        state.name,
        state.role,
        location,
        'HP ' + state.hp + '/6',
        '共 ' + state.turn + ' 回合',
        ...state.items,
        ...state.flags.map((f) => clues[f]),
        ...(v?.marks ?? []).filter(
          (m) => m.endsWith('線') || m.endsWith('同行'),
        ),
      ].join(' · '),
    )
  }
  const available = pool(state)
  get('choices').replaceChildren(
    ...Object.keys(available)
      .filter((t) => !available[t].explore)
      .map((t, i) => {
        const b = document.createElement('button')
        b.className = 'choice'
        const reason = available[t].reason
        const caption = node('div', t)
        if (reason) {
          b.classList.add('special')
          caption.append(node('em', '✦ ' + reason))
        }
        b.append(node('span', String(i + 1).padStart(2, '0')), caption)
        if (available[t]) addRollHint(b, available[t])
        b.onclick = () => submitAction(t)
        return b
      }),
  )
  write('total', String(state.turn))
}
function lock(active: boolean) {
  document
    .querySelectorAll<HTMLButtonElement>('#actions button,#edit')
    .forEach((b) => (b.disabled = active))
}
async function submitAction(raw: string) {
  if (
    pending ||
    current?.ending ||
    (performance.now() - lastAction < 300 && lastAction > 0)
  )
    return
  sound.start()
  const controller = new AbortController()
  pending = controller
  try {
    const text = raw
    lock(true)
    write('notice', '')
    const reply = play(state, text)
    if (pending !== controller) return
    if (
      reply.resolution.die !== null &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      write('notice', '')
      sound.cue('roll')
      await animateRoll(reply.resolution, controller.signal)
      if (pending !== controller) return
    }
    const previousView = document.body.dataset.view
    current = reply
    state = reply.nextState
    lastAction = performance.now()
    if (state.turn === 1) get('history').replaceChildren()
    get('history').prepend(
      node('b', state.events.at(-1)!),
      node('p', reply.story),
    )
    sound.cue(
      !state.hp
        ? 'loss'
        : reply.ending
          ? 'end'
          : interlude(state)?.beat === 0
            ? 'secret'
            : !reply.resolution.success
              ? 'loss'
              : reply.resolution.die
                ? 'win'
                : raw === '使用繃帶'
                  ? 'heal'
                  : 'turn',
    )
    render()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      get('story').animate?.(
        [
          { opacity: 0.4, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 400, easing: 'ease-out' },
      )
    }
    journal.open = false
    get('scene').focus({ preventScroll: true })
    if (
      previousView !== document.body.dataset.view &&
      matchMedia('(max-width:820px)').matches
    )
      window.scrollTo(0, 0)
    else if (get('scene').getBoundingClientRect().top < 0)
      get('scene').scrollIntoView({ block: 'start' })
  } catch (e) {
    if (pending !== controller) return
    if (e instanceof Invalid) {
      write('notice', e.message)
    } else {
      write('notice', '這個行動無法完成，請試試其他做法。')
      console.error(e)
    }
  } finally {
    if (pending === controller) {
      pending = undefined
      lock(false)
    }
  }
}
roles.forEach((role, i) =>
  profession.add(new Option(role + ' · ' + skills[i] + ' +3', role)),
)
get('edit').onclick = () => {
  get<HTMLSelectElement>('edition').value = state.voyage ? 'long' : 'short'
  nickname.value = state.name
  profession.value = state.role
  settings.showModal()
}
get('cancel').onclick = () => settings.close()
get('character').onsubmit = (e) => {
  e.preventDefault()
  state = {
    ...initial(get<HTMLSelectElement>('edition').value === 'long'),
    name: nickname.value,
    role: roles[profession.selectedIndex],
  }
  settings.close()
  render()
}
get('mode').onclick = () => get<HTMLDialogElement>('info').showModal()
get('close').onclick = () => get<HTMLDialogElement>('info').close()
document.querySelectorAll<HTMLButtonElement>('.reset').forEach(
  (b) =>
    (b.onclick = () => {
      if (!confirm('確定要重新開始嗎？目前的進度將會消失。')) return
      pending?.abort()
      pending = undefined
      current = undefined
      state = initial(Boolean(state.voyage))
      lastAction = 0

      write('history', '尚無行動紀錄。')
      get<HTMLDetailsElement>('log').open = false
      write('notice', '')

      lock(false)
      journal.open = false
      render()
      window.scrollTo(0, 0)
    }),
)
render()
