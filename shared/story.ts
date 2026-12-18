import { discovery } from './secrets'
import { harborDetail, setback } from './harbor'
import { choicesFor, passage } from './journey'
import { inVoyage } from './voyage'
import {
  type State,
  type Action,
  type Result,
  type Reply,
  Invalid,
  ending,
  resolve,
  places,
  aids,
} from './rules'
export const opening =
  '碼頭的鐘明明只敲了十二下，海面卻又回了一聲。守鐘人握著斷掉的鐘繩，說渡船上早就沒人了。你手中的提燈，照出船艙裡一隻小小的手。'
const labels = {
  rescue: '登船搜救',
  persuade: '質問守鐘人',
  inspect: '調查鐘塔',
  signal: '用提燈打暗號',
  heal: '使用繃帶',
  stop: '解除鐘機',
  other: '查看周圍環境',
}
export function pool(s: State): Record<string, Action> {
  if (ending(s)) return {}
  if (inVoyage(s)) {
    const choices = choicesFor(s)
    if (s.hp < 6 && s.items.includes('繃帶'))
      choices[labels.heal] = { intent: 'heal', reason: '繃帶 · 耗一輪' }
    const clue = discovery(s)
    if (clue)
      choices[clue.label] = { intent: 'other', look: true, explore: true }
    return choices
  }
  const options: Record<string, Action> = {}
  const add = (intent: keyof typeof labels, label: string = labels[intent]) => {
    options[label] = intent === 'other' ? { intent, look: true } : { intent }
  }
  const has = (f: State['flags'][number]) => s.flags.includes(f)
  const dock = s.location === '碼頭',
    tower = s.location === '鐘塔'
  const assisted = (key: keyof typeof aids, title: string) => {
    if (!s.voyage?.marks.includes(aids[key])) return false
    options[title] = {
      intent: 'other',
      look: true,
      assist: key,
      reason: aids[key],
    }
    return true
  }
  if (!s.turn) {
    add('rescue')
    add('persuade')
    add('inspect')
  } else if (tower) {
    if (has('foundLatch') || has('hasKey')) add('stop')
    if (!has('foundLatch') && !assisted('inspect', '用斷繩勾起鎖舌'))
      add('inspect', '調查塔門暗扣')
  } else if (dock) {
    if (!has('hasKey') && !assisted('persuade', '請他看看胸前的照片，再問一次'))
      add('persuade', '說服守鐘人交出鑰匙')
  } else if (!has('rescued') && !assisted('rescue', '抬起鬆動的艙門救人'))
    add('rescue', '搜救船艙裡的孩子')
  if (s.hp <= 3 && s.items.includes('繃帶')) add('heal')
  const priority = has('rescued')
    ? has('hasKey') || has('foundLatch')
      ? '鐘塔'
      : '碼頭'
    : '渡船'
  if (!s.turn) {
    add('signal')
    add('other')
  }
  for (const target of new Set([priority, ...places] as const)) {
    if (target !== s.location)
      options[target === '碼頭' ? '返回碼頭' : '前往' + target] = {
        intent: 'move',
        target,
      }
  }
  if (!tower && !has('rescued') && !has('survivorConfirmed')) add('signal')
  if (s.hp < 6 && s.items.includes('繃帶')) add('heal')
  add('other')
  if (options[labels.heal]) options[labels.heal].reason = '繃帶 · 耗一輪'
  return options
}
export function parse(s: State, label: string): Action {
  const options = pool(s)
  if (!Object.hasOwn(options, label))
    throw new Invalid('這個選項目前無法使用。')
  return options[label]
}
export function narrate(r: Result, a: Action, text: string): string {
  const s = r.nextState
  const saved = s.flags.includes('rescued')
  const known = s.flags.includes('survivorConfirmed')
  if (inVoyage(s) && s.hp > 0) {
    const lead =
      a.index === undefined &&
      s.voyage!.step === 0 &&
      !r.outcome &&
      a.intent !== 'stop'
        ? narrate({ ...r, nextState: { ...s, voyage: undefined } }, a, text)
        : ''
    return passage(s, lead + r.outcome, a.index !== undefined)
  }
  if (r.ending) {
    const endings = {
      沉入霧中:
        '最後一點燈油灑進潮水。你伸手去抓那點亮光，指縫間卻只有霧。天亮後，碼頭多了一盞不再發光的提燈。',
      黎明渡船:
        '你壓下制動桿，海底的回聲戛然而止。孩子攥著你的衣角，指向霧裡升起的晨光。第一班渡船離岸時，你聽見守鐘人在岸上，一個個念著歸來者的名字。',
      無聲的港口:
        '你扳停鐘機，浪頭在屋簷前退去。全城的人都來道謝。只有你望著遠處空蕩的纜樁，想起那隻還沒來得及握住的小手。',
      潮水抵達: saved
        ? '潮水越過鐘樓的窗。你把孩子托上高處的救生艇，回望一整座沉下去的港口。孩子還記得回家的路，家卻已經不在了。'
        : '海水封住最後一條巷子。渡船的纜繩應聲斷裂，載著那扇小窗，消失在第十三聲鐘的餘音裡。',
    }
    return endings[r.ending as keyof typeof endings]
  }
  if (!r.resolution.success) return setback(s, a)
  if (a.assist)
    return {
      rescue:
        '你將斷木塞進剛才撬開的縫隙，往上一抬。孩子鑽出艙門，緊抓著你不放。「鐘響的時候，媽媽在水底喊我。」',
      persuade:
        '守鐘人低頭看著照片，捏緊了手中的照片。他把鑰匙交給你。「答應我，別再讓這件事重演。」',
      inspect:
        '你撿起塔門旁的斷繩，繞了一個活結，套在剛才露出的鎖舌上。繩子一收，門自己滑開。裡面是一座還在走的倒鐘。',
    }[a.assist]
  const facts = saved
    ? '孩子已在安全處，正裹著毯子等你。'
    : known
      ? '船窗的回光已經證實船上有人。'
      : ''
  switch (a.intent) {
    case 'rescue':
      return '你撬開變形的艙門，把孩子抱到高處。「爺爺說，鐘不停，水就不退。」孩子指向岸上的鐘塔。守鐘人大概知道怎麼進去。'
    case 'persuade':
      return (
        facts +
        '「是我把鐘上緊的，想讓迷航的人聽見。」守鐘人解下銅鑰匙塞進你掌心。「快到鐘塔去，趁它還沒把整片海叫來。」'
      )
    case 'inspect':
      return (
        '你沿著鹽漬摸到一枚暗扣。輕輕一壓，厚重的塔門就開了。制動桿在齒輪間忽隱忽現。' +
        (saved ? '孩子已經安全，可以停鐘了。' : '一旦停鐘，退潮會把渡船帶走。')
      )
    case 'signal':
      return '你用提燈向渡船打出暗號。片刻後，船窗裡也閃了兩下，接著是急促的敲擊。船上確實有人，得趕緊登船搜救。'
    case 'heal':
      return (
        '你用最後一卷繃帶裹緊傷口。疼痛稍退，遠處又傳來齒輪咬合的聲音。' + facts
      )
    default:
      return harborDetail(s, a, text)
  }
}
export function localReply(r: Result, a: Action, text: string): Reply {
  return {
    ...r,
    story: narrate(r, a, text),
    choices: r.ending ? [] : Object.keys(pool(r.nextState)),
  }
}
export function play(s: State, text: string, roll?: () => number) {
  const a = parse(s, text)
  return localReply(resolve(s, a, text, roll), a, text)
}
