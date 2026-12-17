// Arabic, Hebrew, Persian, Urdu and others read from right to left. Each piece of text picks its own direction.
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u, LETTER = /\p{L}/u

/** 'rtl', 'ltr', or nothing when there are no letters. Looks at all the words, because "Sip شغّال" is Arabic and "سلام means hello" is English. */
export function dirOf(text = '') {
  let rtl = 0, ltr = 0
  for (const word of text.replace(/```[\s\S]*?(```|$)|`[^`]*`|https?:\/\/\S+/g, ' ').split(/\s+/)) if (LETTER.test(word)) RTL.test(word) ? rtl++ : ltr++
  return rtl || ltr ? (rtl * 2 >= ltr ? 'rtl' : 'ltr') : undefined
}

const textOf = node => node.type === 'text' ? node.value : node.tagName === 'code' || node.tagName === 'pre' ? '' : (node.children ?? []).map(textOf).join(node.tagName === 'p' || node.tagName === 'span' ? '' : ' ')
/** For Markdown: every paragraph, heading, list and table of an answer. Code stays left to right. */
export const direction = () => tree => { for (const node of tree.children) if (node.type === 'element') node.properties = { ...node.properties, dir: node.tagName === 'pre' ? 'ltr' : dirOf(textOf(node)) } }
