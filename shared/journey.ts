import { keepsakes } from './unlocks'
import { enter, hiddenEnd, interlude, nextBeat, secretStories } from './secrets'
import type { Action, State } from './rules'
import { earned, scene, length, inVoyage } from './voyage'

export const chapters = [
  '霧港的第十三聲鐘',
  '沉沒的舊城',
  '封船聽證會',
  '最後的夜航',
]
export function chapter(s: State) {
  const n = s.voyage?.step ?? -1
  return n < 0 ? 0 : n < 8 ? 1 : n < 16 ? 2 : 3
}
export function choicesFor(s: State): Record<string, Action> {
  const [, , , ...choices] = scene(s)
  return Object.fromEntries(
    choices.map(([label, , , skill, , reason], index) => [
      label,
      { intent: 'other', index, skill, reason, look: !skill },
    ]),
  )
}
export function advance(
  s: State,
  a: Action,
  success: boolean,
  changes: string[],
) {
  const v = s.voyage!
  if (v.step < 0) {
    if (s.turn < 5 && !s.flags.includes('stopped')) return ''
    v.step = 0
    changes.push('第二章開啟')
    return ''
  }
  if (a.explore) return enter(s, changes)
  if (a.intent === 'heal') return '你重新紮緊繃帶，調勻呼吸。'
  const [, , , ...options] = scene(s)
  const choice = options[a.index!]
  const [label, outcome, mark, , failure] = choice
  if (success && mark && !v.marks.includes(mark)) {
    v.marks.push(mark)
    if (keepsakes.has(mark) && !s.items.includes(mark)) s.items.push(mark)
    if (mark === '接手值勤' && !s.items.includes('總鑰匙')) {
      s.items.push('總鑰匙')
      v.marks.push('總鑰匙')
      changes.push('總鑰匙')
    }
    if (mark === '雙頻廣播')
      for (const m of ['高地避難', '全城知情'])
        if (!v.marks.includes(m)) v.marks.push(m)
    changes.push(mark)
    if (mark === '遲來的救援') s.flags.push('rescued')
  }
  const side = interlude(s)
  if (side) nextBeat(s, changes)
  else v.step++
  if (!side && [8, 16].includes(v.step)) {
    const hp = Math.min(2, 6 - s.hp)
    if (s.hp > 0 && hp) {
      s.hp += hp
      changes.push('休整 HP +' + hp)
    }
  }
  return success ? outcome : (failure ?? '你沒能完成「' + label + '」。')
}
export function finale(s: State) {
  const special = hiddenEnd(s)
  if (special) return special
  if (s.voyage?.step !== length) return null
  const has = (m: string) => earned(s, m)
  const safe =
    has('側航道通行') ||
    has('雙線接通') ||
    has('防潮牆') ||
    has('分洪成功') ||
    has('高地避難') ||
    has('岸鐘固定') ||
    s.flags.includes('stopped')
  const aboard =
    has('調度令') ||
    has('全員上船') ||
    has('備用小艇') ||
    (!has('提前離岸') && (has('乘客脫困') || has('浮板') || has('替身同行')))
  const gate =
    has('側航道通行') ||
    has('小滿同行') ||
    has('雙線接通') ||
    has('海閘開啟') ||
    has('人力閘') ||
    has('海鐘先行') ||
    has('北方航線')
  const proof =
    has('雙份證詞') ||
    has('聯名書') ||
    has('薪資簿') ||
    has('隱墨密約') ||
    has('守鐘人作證') ||
    has('沉船名冊') ||
    has('船長證詞') ||
    has('原始錄音') ||
    has('港務長認罪')
  if (has('守港')) return safe ? '守燈人的清晨' : '屋頂上的港口'
  if (has('返航')) return aboard && gate ? '十二人的歸途' : '霧裡的渡船人'
  if (
    has('契約裂縫') &&
    proof &&
    (has('全城知情') || has('家人應答') || has('十二人名'))
  )
    return '第十四聲'
  return has('無影') || has('自願留名') ? '下一任守鐘人' : '沒有明天的車票'
}
export const epilogues = {
  ...secretStories,
  守燈人的清晨:
    '霧港保住了。市場開張時，你聽見有人在魚攤前練習念那些曾被禁止提起的名字。',
  屋頂上的港口:
    '靠岸時，街道早已成了河道。你們拆下船板，在屋頂與屋頂之間架起了新碼頭。',
  十二人的歸途:
    '穿過水幕的那一刻，十二道倒影有了重量。十二名失蹤者踏上棧橋。一位白髮男子在碼頭跪下，對著比自己還年輕的女人叫了一聲媽。',
  霧裡的渡船人:
    '靠岸時，有些名字依然沒有回音。你放下跳板，等最後一聲汽笛響過便再度出航。從此每逢起霧，總有人替你在碼頭留一碗熱湯。',
  第十四聲:
    '當最後一個乘客的名字在水面上回響，契約碎成了雪。鐘響了第十四下。這一次，時間終於往前走了一秒。',
  下一任守鐘人:
    '鐘碎了，胸口卻傳來規律的敲擊。契約照著你留下的印記找到了新主人。你有十三年時間，去想出另一個答案。',
  沒有明天的車票:
    '碎片在空中重新拼合。沒有人能替你證明契約無效。你睜開眼，手裡是一張十三年前的單程票。',
}
export function passage(s: State, outcome: string, advanced: boolean) {
  const end = finale(s)
  if (end) {
    if (hiddenEnd(s)) return outcome + '\n\n' + epilogues[end]
    const child =
      end === '沒有明天的車票'
        ? '船票背後，浮出一模一樣的求救暗號。'
        : s.flags.includes('rescued')
          ? earned(s, '鐘師歸船') || earned(s, '鐘師獲釋')
            ? '孩子撲進母親懷裡。'
            : '孩子替你收起了那盞燈。'
          : '你的口袋裡，還有那隻無人認領的童鞋。'
    const witness =
      end === '沒有明天的車票'
        ? ''
        : earned(s, '老杜同行')
          ? '老杜把鉛靴掛在碼頭，改行教人游泳。'
          : earned(s, '阿梨同行') && !earned(s, '阿梨的戒心')
            ? '阿梨替這一夜寫了齣新戲。'
            : earned(s, '阿澄同行')
              ? '阿澄在清晨的廣播裡念出了你的名字。'
              : ''
    return (
      outcome +
      epilogues[end] +
      '\n\n' +
      child +
      witness +
      (end !== '沒有明天的車票' && earned(s, '小滿同行')
        ? '小滿把懷錶留在碼頭。從這天起，她只在想唱歌時數拍子。'
        : '')
    )
  }
  if (!inVoyage(s)) return outcome
  const v = s.voyage!
  let bridge = ''
  if (!interlude(s) && outcome && advanced) {
    if (v.step === 2 && s.flags.includes('rescued'))
      bridge = '孩子把回程票繫在腕上，答應在車廂裡等你。'
    if (v.step === 8)
      bridge =
        (s.flags.includes('rescued')
          ? '孩子坐在你身旁，把毛巾擰乾。'
          : '列車駛出月台，那塊碎板已經不見了。') + '終點站就在海關門口。'
    if (v.step === 10)
      bridge = '傳喚鈴響，兩條走廊盡頭的門同時打開。你被領上聽證席。'
    if (v.step === 14) bridge = '備用電源接通，綠色的出口燈一路亮向鐘樓橋。'
    if (v.step === 17 && !earned(s, '小滿同行'))
      bridge = '你穿過水幕，踩上歸燕號的甲板。'
    if (v.step === 20) bridge = '船頭的銅板向兩側滑開，露出控制雙鐘的接線盤。'
  }
  return [outcome + bridge, scene(s)[2]].filter(Boolean).join('\n\n')
}
