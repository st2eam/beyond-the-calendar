export const chapterPalette = {
  terracotta: { label: '浅陶红', fill: '#e4b7ae', holidayFill: '#984a40' },
  moss: { label: '浅芽绿', fill: '#cbdab1', holidayFill: '#4a642c' },
  ochre: { label: '浅麦黄', fill: '#e7d39c', holidayFill: '#78551d' },
  plum: { label: '浅梅紫', fill: '#d9c0de', holidayFill: '#72416f' },
  rose: { label: '浅玫瑰粉', fill: '#efbfd1', holidayFill: '#9b3f66' },
  apricot: { label: '浅杏橙', fill: '#efc49f', holidayFill: '#a35021' },
  butter: { label: '浅奶油黄', fill: '#f2e1a8', holidayFill: '#796007' },
  sand: { label: '浅砂色', fill: '#ddc6b6', holidayFill: '#775747' },
  willow: { label: '浅柳黄绿', fill: '#dce2a7', holidayFill: '#58630b' },
  mint: { label: '浅薄荷绿', fill: '#bce2cb', holidayFill: '#227049' },
  jade: { label: '浅玉青', fill: '#b1d8cc', holidayFill: '#216457' },
  aqua: { label: '浅海盐蓝', fill: '#b2dfe3', holidayFill: '#10616a' },
  sky: { label: '浅晴空蓝', fill: '#bfdaf2', holidayFill: '#254b89' },
  periwinkle: { label: '浅长春蓝', fill: '#c1ccea', holidayFill: '#424b84' },
  lilac: { label: '浅丁香紫', fill: '#e4d4f1', holidayFill: '#634378' },
  slate: { label: '浅雾灰', fill: '#cdd2da', holidayFill: '#4a5664' },
} satisfies Record<string, { label: string; fill: string; holidayFill: string }>

export type ChapterColor = keyof typeof chapterPalette

export const chapterColorOptions = Object.keys(chapterPalette) as ChapterColor[]
