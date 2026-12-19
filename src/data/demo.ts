import type { Row } from '../domain/model'
import type { Repository } from './notion'
const samples = [
  {
    name: 'いつの間にか',
    key: 'vocabulary:いつの間にか:meaning',
    kind: 'Vocabulary',
    front: 'いつの間にか',
    back: '不知不觉间',
    reading: 'いつのまにか',
    example: 'いつの間にか夕方になっていた。',
    translation: '不知不觉已经到了傍晚。',
    tags: ['time'],
    level: 'N3',
  },
  {
    name: 'からといって',
    key: 'grammar:からといって:usage',
    kind: 'Grammar',
    front: '〜からといって\n意思与典型用法？',
    back: '不能仅仅因为……就……',
    example: '安いからといって、必要のないものまで買うべきではない。',
    translation: '不能只因为便宜，就连不需要的东西也买。',
    explanation: '前接普通形，后面常用否定表达，指出理由不足以推出结论。',
    tags: ['reason'],
    level: 'N2',
  },
  {
    name: 'そうだ：样态与传闻',
    key: 'contrast:そうだ:appearance-vs-hearsay',
    kind: 'Contrast',
    front: '雨が降りそうだ。／雨が降るそうだ。\n区别是什么？',
    back: '看起来要下雨。／听说要下雨。',
    explanation: '动词样态用ます形去ます＋そうだ。传闻用普通形＋そうだ。',
    tags: ['hearsay'],
    level: 'N4',
  },
  {
    name: '起きる：意向形',
    key: 'mistake:起きる:volitional',
    kind: 'Mistake',
    front: '起きる → 意向形？',
    back: '起きよう',
    reading: 'おきよう',
    mistake: '曾误判为五段动词，以为是おこう。',
    explanation: '一段动词去る＋よう。',
    example: '明日は早く起きよう。',
    translation: '明天早点起床吧。',
    tags: ['verb-conjugation'],
    level: 'N4',
  },
  {
    name: '診察券',
    key: 'vocabulary:診察券:meaning',
    kind: 'Vocabulary',
    front: '診察券',
    back: '就诊卡（医疗机构用于识别就诊者的卡）',
    reading: 'しんさつけん',
    example: '診察券をお持ちですか。',
    translation: '您带就诊卡了吗？',
    tags: ['health'],
    level: 'Unclassified',
  },
] as const
export function demoRows(): Row[] {
  return samples.map((s, i) => ({
    source: 'demo',
    id: 'sample-' + i,
    added: new Date(Date.UTC(2026, 0, 6 - i)).toISOString(),
    edited: '',
    status: 'Active',
    reading: '',
    example: '',
    translation: '',
    explanation: '',
    mistake: '',
    lesson: '',
    remote: null,
    ...s,
    tags: [...s.tags],
  }))
}
export class MockRepository implements Repository {
  constructor(
    public source: string,
    public rows = demoRows(),
  ) {}
  async snapshot() {
    return structuredClone(this.rows)
  }
  async get(id: string) {
    return structuredClone(this.rows.find((r) => r.id === id)!)
  }
  async write(id: string, remote: Row['remote']) {
    const row = this.rows.find((r) => r.id === id)!
    row.remote = remote
    return structuredClone(row)
  }
}
