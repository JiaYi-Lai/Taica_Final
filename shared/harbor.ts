import type { State, Action } from './rules'

// 每一輪潮況只出現一次，讓折返、搜尋與等待都能推進港口的時間。
const tide = [
  '岸上第一盞煤氣燈滅了。有人在遠處吹了一記短哨。',
  '魚市的木箱浮了起來。一尾銀魚從箱縫鑽出，游過街道。',
  '賣報的小販正把報紙墊進門縫。頭版的日期，竟是十三年前的今天。',
  '海關屋頂升起一面黃旗。離港的最後一班船已經誤點。',
  '一張半濕的船票掠過你腳邊，上頭的墨跡還沒乾。',
  '水漫過靴口。高處的旅店開了窗，住客開始往下放繩梯。',
  '霧裡傳來呼喊，接著是一片瓦頂滑進水裡的聲響。',
  '礁石全沒了。碼頭和海之間，只剩一排燈火勾出岸線。',
  '最後一盞航燈轉紅。下一道浪抵達前，你只來得及再做一件事。',
]
const details = {
  碼頭: [
    '守鐘人一手攥著斷繩，一手護著腰間的銅鑰匙。靠岸的跳板還能通往渡船。',
    '你發現鐘繩斷口很齊。有人在第十二響之前就割斷了它，可海底的鐘仍在走。',
    '守鐘人低頭看著掌心的繩痕。「我試過拉住它。去塔門找那片銅魚吧。」',
  ],
  渡船: [
    '艙門上劃著量身高的刻痕。最矮的一道旁邊，刻著一枚小鐘。',
    '船長室裡掛著一串空鑰匙圈。唯一的銅牌寫著「塔門備鑰，已交守鐘人」。',
    '掀開防水布，底下壓著一張海圖。有人用鉛筆把鐘塔和船底連成了一條線。',
  ],
  鐘塔: [
    '震動從石階底下傳來。每響一次，門框下那片魚形銅飾便抬起一點。',
    '銅魚的尾巴磨得發亮，周圍卻滿是綠鏽。常有人在這裡開門。',
    '你貼耳聽見齒輪之間有一小段空隙，正好夠手指伸進門縫摸索暗扣。',
  ],
}
export function harborDetail(s: State, a: Action, text: string) {
  const known =
    s.flags.includes('survivorConfirmed') && !s.flags.includes('rescued')
  const detail = details[s.location]
  let line = detail[(s.turn - 1) % detail.length]
  if (s.location === '碼頭' && s.flags.includes('hasKey'))
    line =
      '守鐘人把斷繩繫成救生索，空著的鑰匙鉤在腰間晃動。他已把進塔的決定交給你。'
  if (
    s.location === '鐘塔' &&
    (s.flags.includes('foundLatch') || s.flags.includes('hasKey'))
  )
    line =
      '通往機房的路已經打通。牆上的警告寫著「停機後，退潮將捲走一切未繫牢的船隻」。'
  if (s.location === '渡船' && s.flags.includes('rescued'))
    line = '艙門敞著。孩子留在長椅上的圖畫裡，鐘塔底下還藏著一座倒過來的塔。'
  if (known && s.location !== '鐘塔')
    line =
      a.skill === '交涉'
        ? '「我知道船上有人。」守鐘人的聲音穿過霧氣。「別讓那孩子也等上十三年。」'
        : '短短兩下，船窗又送來同樣的回光。船上有人，跳板卻已在鬆動。'
  const lead =
    a.intent === 'move'
      ? '你抵達' + s.location + '。'
      : '你試著「' + text + '」。'
  return lead + line + ' ' + tide[s.turn - 1]
}
export function setback(s: State, a: Action) {
  const count = s.events.filter((e) => e.includes('（失敗）')).length
  const lines = {
    rescue: [
      '一塊門板橫在你和孩子之間。你伸手去扳，掌心被木刺劃破。',
      '孩子從另一側推了推門。「往上抬！」門軸突然鬆脫，砸中你的腳。',
    ],
    persuade: [
      '他猛地扯回鐘繩，繩尾掃過你的臉。「你也想把他們都忘了嗎？」',
      '他往後退了一步。你踩空跌在繫船樁旁，卻看清他胸前別著一張孩子的照片。',
    ],
    inspect: [
      '門框裡彈出一根鏽釘。你縮回手，注意到銅魚尾端有幾道新鮮的刮痕。',
      '鎖舌只退了一半便卡死。你擦掉指節上的血，聽見牆後有第二道彈簧響。',
    ],
    signal: [
      '燈罩濺上鹽水，你擦拭時被裂口割傷。這次船窗沒有回光。',
      '一陣風掀翻燈蓋，火舌舔過指背。你得等船身轉正才照得進去。',
    ],
    other: [
      '甲板和石階都覆著一層海藻，你腳下一滑，撞傷膝蓋。',
      '暗流把碎木推向你。你來得及護住燈，手腕卻挨了重重一下。',
    ],
  }
  const key = a.intent as keyof typeof lines
  return lines[key][(count - 1) % 2] + ' ' + tide[s.turn - 1]
}
