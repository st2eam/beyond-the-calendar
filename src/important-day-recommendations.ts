import type { LifeSnapshot } from './storage'

export type ImportantDaySuggestion = {
  title: string
  date?: string
}

const importantDayIdeas = [
  '第一次独自旅行', '大学毕业', '和家人久别重逢', '搬进新家',
  '第一次看到海', '入职新公司', '把新领养的宠物带回家', '第一次登台表演',
  '搬到另一座城市', '收到录取通知书', '和家人完成约定已久的旅行', '作品正式发表',
  '第一次自驾旅行', '收到心仪的工作录用通知', '为父母庆祝重要生日', '第一次参加比赛',
  '看见一直想看的日出', '独立负责的项目正式上线', '带家人去他们一直想去的地方', '跑完为之训练很久的比赛',
  '第一次出国', '用外语完成重要的交流', '拥有了自己的住处', '学会一道有家里味道的菜',
  '第一次登上山顶', '完成毕业答辩', '用自己的收入实现一个心愿', '第一次参加志愿活动',
  '第一次独自露营', '拿到驾照', '第一次给未来的自己写信', '第一次见到喜欢的歌手',
  '第一次在陌生城市过生日', '第一次教会别人一项技能', '多年栽种的花终于开了', '完成坚持了很久的目标',
  '第一次坐飞机', '学会骑自行车', '领结婚证', '修复一件承载回忆的旧物',
  '第一次坐夜间火车', '学会游泳', '孩子出生那天', '把心仪已久的房间布置好',
  '第一次坐船出海', '拥有自己的工作室', '为挚友庆祝重要生日', '第一次用胶片拍照',
  '在海外结束一段生活', '拿到期待已久的签证', '第一次和好朋友住在一起', '第一次用乐器弹完一首曲子',
  '第一次走进沙漠', '签下新家的租约', '和分别已久的人再见面', '和合唱团完成一场演出',
  '第一次看见雪', '还清一笔长期负担的债务', '和曾经疏远的人和解', '自己的作品入选展览',
  '第一次走在冰面上', '攒够一笔应急金', '第一次收到一封手写信', '第一次做出自己的陶器',
  '第一次在山里看星星', '攒够了去梦想目的地的旅费', '给多年未联系的朋友写信', '完成一部筹备已久的短片',
  '第一次看到银河', '开始独立生活', '和多年未见的好友重逢', '录下自己创作的一首歌',
  '第一次徒步穿过森林', '离开生活多年的城市', '和好友重走一条有回忆的路', '完成写给家人的一本故事集',
  '第一次逛博物馆', '过了一个自己定义的生日', '第一次和朋友一起跨年', '第一次用毛线织完一样东西',
  '第一次看现场戏剧', '达到一个重要的储蓄目标', '和并肩多年的同事告别', '办成期待已久的家庭宴席',
  '第一次走进美术馆', '在常住的地方有了归属感', '第一次为一位长辈录下故事', '实现一个家人的生日愿望',
  '第一次在旅行中寄明信片', '抵达向往多年的地方', '第一次写下家人的拿手菜谱', '第一次做饭招待朋友',
  '完成一次背包远行', '一个重要提案被采纳', '和通信多年的笔友见面', '和最亲近的人一起过节',
  '完成一段跨越时区的远行', '通过一次重要的面试', '去远方探望一位老朋友', '第一次做成一份手工礼物',
  '完成期待多年的返乡之旅', '向观众介绍自己的作品', '向信任的人说出埋在心底很久的话', '完成第一本诗集',
  '找回一本小时候很喜欢的书', '晋升到新的职责', '和朋友一起完成共同目标', '拍了一张久违的全家福',
  '第一次到另一座城市看展览', '主持一场重要的活动', '第一次主动约朋友谈心', '一个多年的想法终于落地',
  '在旅途中结下一段友谊', '决定换一个职业方向', '重要的人收到了筹划很久的惊喜', '为一段生活整理出一本相册',
  '第一次参加图书分享会', '带完自己的第一个新人', '第一次和朋友合写一个故事', '发布自己的播客',
  '第一次在湖边看日落', '收到一封改变创作方向的回信', '第一次把家里的老照片翻拍下来', '为人生的一个新阶段拍照留念',
  '第一次用天文望远镜看月亮', '完成关键实验', '第一次听家人讲他们小时候的事', '发布一份对别人有用的教程',
  '第一次看到候鸟迁徙', '第一次读完一本外文原著', '结束多年异乡生活后回家过节', '个人展览开幕',
  '第一次参加音乐节', '卖出一件自己创作的作品', '见证发小成家', '把有纪念意义的旧衣服重新穿上',
  '第一次看体育现场比赛', '通过一项重要的资格考试', '朋友搬进了期待已久的新家', '修复一件想留下的家传物品',
  '学会滑冰', '重返课堂', '帮一个人渡过难关', '收获第一次亲手种的蔬菜',
  '第一次完成一次骑行旅行', '开始学习一个全新的领域', '陪家人实现一个多年的心愿', '收获自己栽种多年的果实',
  '完成一场练习很久的舞蹈表演', '用外语完成一场重要展示', '和家人庆祝一个来之不易的成就', '宠物康复出院',
  '完成一个从小就想实现的运动目标', '自己的程序正式发布', '收到朋友托付的一份重要责任', '纪念宠物来到家里的日子',
  '第一次参加接力赛', '公开展示研究成果', '记住有人伸手拉了自己一把的那天', '亲手建好属于自己的小空间',
  '第一次参加社区运动会', '办成一场自己组织的活动', '整理出一箱保存多年的家庭回忆', '把珍藏的物件交给新的主人',
  '走完一条准备了很久的徒步路线', '完成一段长期志愿服务', '为自己做出一个重要决定', '从长期忙碌中重新找回节奏',
  '完成一趟比想象中更艰难的旅程', '完成一个持续数月的学习计划', '主动为一件重要的事寻求帮助', '完成一项重要的健康目标',
  '和喜欢的人看一场期待已久的演出', '和老同学合作完成一项作品', '当面感谢改变过自己的人', '写信给走过难关的自己',
  '重访改变过自己的地方', '读完一本改变过自己看法的书', '陪重要的人度过一段难熬的时间', '写完记录一个人生阶段的日记',
]

function milestoneWording(title: string) {
  return title.trim()
    .replace(/^第一次\s*(?=学会|练会|掌握)/u, '')
    .replace(/^(学会|练会|掌握)了(?=.)/u, '$1')
}

function titleKey(title: string) {
  return milestoneWording(title.normalize('NFKC')).replace(/\s+/g, '').toLowerCase()
}

const ideaTitles = new Map(importantDayIdeas.map((title) => [titleKey(title), title]))
const milestoneAliases = new Map([
  ['毕业', '毕业那天'],
  ['搬家', '搬进新家'],
  ['升职', '晋升到新的职责'],
])

function eventSuggestionTitle(text: string) {
  const phrase = text.trim()
    .replace(/^今天(?:是)?[，,\s]*/u, '')
    .replace(/^我(?:们)?(?:的)?\s*/u, '')
    .split(/[，,、：:]/u, 1)[0]
    .trim()
  const title = milestoneWording(phrase.replace(/了$/u, ''))
  const key = titleKey(title)
  const known = ideaTitles.get(titleKey(phrase)) ?? ideaTitles.get(key) ?? milestoneAliases.get(key)
  if (known) return known

  if (!/^(?:第一次|学会|练会|掌握).{2,20}$/u.test(title) ||
    /(?:计划|打算|准备|希望|想要|还没|能不能|要不要|视频(?:通话|团聚)|视频和家人)/u.test(title)) return undefined
  return title
}

export function recommendImportantDays({ records, importantDays }: Pick<LifeSnapshot, 'records' | 'importantDays'>, today: string): ImportantDaySuggestion[] {
  const seen = new Set(importantDays.map(({ title }) => titleKey(title)))
  const dated: ImportantDaySuggestion[] = []

  for (const [date, record] of Object.entries(records).sort(([a], [b]) => a.localeCompare(b))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) continue
    const lines = (record.note ?? '').split(/[。！？!?；;\n]/u)
    for (const text of [...(record.tags ?? []), ...lines]) {
      const title = eventSuggestionTitle(text)
      if (!title) continue
      const key = titleKey(title)
      if (seen.has(key)) continue
      seen.add(key)
      dated.push({ title, date })
    }
  }

  const ideas = importantDayIdeas.filter((title) => !seen.has(titleKey(title))).map((title) => ({ title }))
  dated.reverse()
  return [...dated.slice(0, 2), ...ideas.slice(0, 2), ...dated.slice(2), ...ideas.slice(2)]
}

export function shuffleImportantDaySuggestions(suggestions: ImportantDaySuggestion[], seed: number) {
  const shuffled = [...suggestions]
  // Keep the order stable if the form rerenders during this visit.
  let state = seed >>> 0
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const swap = Math.floor((state / 0x100000000) * (index + 1))
    const previous = shuffled[index]
    shuffled[index] = shuffled[swap]
    shuffled[swap] = previous
  }
  return shuffled
}
