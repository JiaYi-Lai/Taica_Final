// 六拍一小節。低音、五度與玻璃琴分開起音，為對話留出空隙。
const scores = [
  [
    [38, 45, 53, 57, 64],
    [34, 41, 50, 57, 60],
    [41, 48, 55, 57, 60],
    [36, 43, 52, 55, 62],
  ],
  [
    [38, 45, 53, 60, 65],
    [33, 40, 52, 55, 60],
    [34, 41, 50, 57, 62],
    [31, 38, 50, 53, 57],
  ],
  [
    [31, 38, 46, 53, 57],
    [33, 40, 48, 52, 58],
    [38, 45, 53, 57, 60],
    [33, 40, 49, 52, 55],
  ],
  [
    [34, 41, 50, 53, 60],
    [36, 43, 52, 55, 62],
    [38, 45, 53, 57, 65],
    [41, 48, 55, 60, 64],
  ],
  [
    [35, 42, 50, 57, 61],
    [31, 38, 50, 54, 61],
    [40, 47, 55, 59, 66],
    [33, 40, 52, 59, 62],
  ],
  [
    [41, 48, 57, 60, 65],
    [36, 43, 52, 55, 64],
    [34, 41, 53, 57, 62],
    [41, 48, 55, 57, 60],
  ],
]
type Channel = 'music' | 'effects'
export type Cue =
  'turn' | 'roll' | 'win' | 'loss' | 'secret' | 'end' | 'heal' | 'talk'
const cues: Record<Cue, number[]> = {
  turn: [52, 59],
  roll: [43, 51, 48, 55, 50, 61],
  win: [62, 69, 74],
  loss: [49, 43, 38],
  secret: [71, 78, 81, 86],
  end: [50, 57, 65, 69, 76, 77],
  heal: [60, 64, 67],
  talk: [69],
}
export function soundtrack() {
  let ctx: AudioContext | undefined
  let buses: Record<Channel, GainNode>
  let timer: number | undefined,
    theme = 0,
    measure = 0,
    next = 0
  const enabled = { music: true, effects: true }
  function tone(
    channel: Channel,
    n: number,
    start: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
  ) {
    if (!ctx || !enabled[channel]) return
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    osc.type = type
    osc.frequency.value = 440 * 2 ** ((n - 69) / 12)
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(
      volume,
      start + Math.min(duration * 0.15, 0.18),
    )
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(env).connect(buses[channel])
    osc.start(start)
    osc.stop(start + duration + 0.02)
  }
  function schedule() {
    if (
      !ctx ||
      document.hidden ||
      !enabled.music ||
      next > ctx.currentTime + 0.25
    )
      return
    const t = Math.max(ctx.currentTime, next)
    const notes = scores[theme][measure % 4]
    const beat = [0.82, 0.74, 0.62, 0.69, 0.92, 0.87][theme]
    tone('music', notes[0], t, beat * 7, 0.085, 'triangle')
    tone('music', notes[1], t + 0.25, beat * 6, 0.056)
    const pattern = measure % 2 ? [3, 2, 4, 3] : [2, 3, 4, 2]
    pattern.forEach((k, i) => {
      const at = t + [0, 1.5, 2.5, 4][i] * beat
      tone('music', notes[k], at, beat * 4, 0.054)
      tone('music', notes[k] + 12, at, beat * 1.6, 0.013)
    })
    next = t + beat * 6
    measure++
  }
  function stopLoop() {
    window.clearInterval(timer)
    timer = undefined
  }
  function start() {
    if (
      !window.AudioContext ||
      document.hidden ||
      (!enabled.music && !enabled.effects)
    )
      return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        buses = { music: ctx.createGain(), effects: ctx.createGain() }
        for (const k of ['music', 'effects'] as const) {
          buses[k].gain.value = Number(enabled[k])
          buses[k].connect(ctx.destination)
        }
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      if (enabled.music && timer === undefined) {
        schedule()
        timer = window.setInterval(schedule, 160)
      }
    } catch {
      stopLoop()
    }
  }
  function cue(kind: Cue) {
    if (!ctx || !enabled.effects || document.hidden) return
    const dice = kind === 'roll',
      short = dice || kind === 'turn' || kind === 'talk'
    const now = ctx.currentTime
    cues[kind].forEach((n, i) =>
      tone(
        'effects',
        n,
        now + i * (dice ? 0.063 : 0.106),
        dice ? 0.065 : short ? 0.19 : 1.35,
        short ? 0.06 : 0.083,
        short ? 'triangle' : 'sine',
      ),
    )
  }
  function setTheme(index: number) {
    if (theme === index) return
    theme = index
    measure = 0
  }
  function toggle(k: Channel) {
    enabled[k] = !enabled[k]
    if (!enabled.music) stopLoop()
    start()
    if (ctx)
      buses[k].gain.setTargetAtTime(Number(enabled[k]), ctx.currentTime, 0.025)
    if (enabled[k] && k === 'effects') cue('win')
    return enabled[k]
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) {
      stopLoop()
      void ctx.suspend().catch(() => {})
    } else start()
  })
  return { start, toggle, cue, setTheme }
}
