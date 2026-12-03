import {
    Code, DataObject, FormatBold, FormatItalic, FormatListBulleted, FormatListNumbered, FormatQuote,
    HelpOutline, HorizontalRule, Image as ImageIcon, Lightbulb, Link as LinkIcon, Movie, StrikethroughS,
    TableChart, TaskAlt, Title, UnfoldMore, YouTube
} from "@mui/icons-material";
import { useState } from "react";

/*
 * Formatting helpers for the article content textarea.
 * Works on any controlled <textarea> (incl. MUI TextareaAutosize) via a ref.
 */

const wrap = (before, after, placeholder) => ({ type: 'wrap', before, after, placeholder })
const prefix = (text) => ({ type: 'prefix', text })
const block = (text) => ({ type: 'block', text })

export const MARKDOWN_ACTIONS = {
    heading: { label: 'Heading', icon: Title, action: prefix('## ') },
    bold: { label: 'Bold (Ctrl+B)', icon: FormatBold, action: wrap('**', '**', 'bold text') },
    italic: { label: 'Italic (Ctrl+I)', icon: FormatItalic, action: wrap('_', '_', 'italic text') },
    strike: { label: 'Strikethrough', icon: StrikethroughS, action: wrap('~~', '~~', 'text') },
    link: { label: 'Link (Ctrl+K)', icon: LinkIcon, action: wrap('[', '](https://)', 'link text') },
    quote: { label: 'Quote', icon: FormatQuote, action: prefix('> ') },
    code: { label: 'Inline code', icon: Code, action: wrap('`', '`', 'code') },
    codeblock: { label: 'Code block', icon: DataObject, action: wrap('\n```js\n', '\n```\n', 'console.log("hello")') },
    ul: { label: 'Bulleted list', icon: FormatListBulleted, action: prefix('- ') },
    ol: { label: 'Numbered list', icon: FormatListNumbered, action: prefix('1. ') },
    task: { label: 'Task list', icon: TaskAlt, action: prefix('- [ ] ') },
    table: { label: 'Table', icon: TableChart, action: block('| Column 1 | Column 2 |\n| --- | --- |\n| Cell | Cell |') },
    hr: { label: 'Divider', icon: HorizontalRule, action: block('---') },
    image: { label: 'Image', icon: ImageIcon, action: block('![describe the image](https://example.com/image.png)') },
    youtube: { label: 'YouTube video', icon: YouTube, action: block('<youtube url="https://www.youtube.com/watch?v=VIDEO_ID"></youtube>') },
    video: { label: 'Video file (.mp4/.webm)', icon: Movie, action: block('<video src="https://example.com/clip.mp4"></video>') },
    callout: { label: 'Callout box', icon: Lightbulb, action: block('<callout type="tip" title="Tip">\n\nWrite **markdown** here.\n\n</callout>') },
    details: { label: 'Collapsible section', icon: UnfoldMore, action: block('<details>\n<summary>Click to expand</summary>\n\nHidden **markdown** content.\n\n</details>') },
}

const GROUPS = [
    ['heading', 'bold', 'italic', 'strike', 'link'],
    ['quote', 'code', 'codeblock'],
    ['ul', 'ol', 'task', 'table', 'hr'],
    ['image', 'youtube', 'video', 'callout', 'details'],
]

/**
 * Returns { apply(actionKey), onKeyDown } bound to a textarea ref + controlled value.
 */
export function useMarkdownEditor(textareaRef, value, setValue) {
    const apply = (key) => {
        const def = MARKDOWN_ACTIONS[key]
        const el = textareaRef.current
        if (!def) return
        const text = value || ""
        const start = el ? el.selectionStart : text.length
        const end = el ? el.selectionEnd : text.length
        const selected = text.slice(start, end)
        const a = def.action
        let insert, selStart, selEnd, from = start, to = end

        if (a.type === 'wrap') {
            const inner = selected || a.placeholder
            insert = a.before + inner + a.after
            selStart = start + a.before.length
            selEnd = selStart + inner.length
        } else if (a.type === 'prefix') {
            // apply to every selected line (or the current line)
            from = text.lastIndexOf('\n', start - 1) + 1
            const lines = text.slice(from, end).split('\n')
            insert = lines.map((l, i) => (a.text === '1. ' ? `${i + 1}. ` : a.text) + l).join('\n')
            selStart = from + insert.length
            selEnd = selStart
        } else {
            const before = text.slice(0, start)
            const lead = before.length === 0 || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
            insert = `${lead}${a.text}\n\n`
            selStart = start + lead.length
            selEnd = selStart + a.text.length
        }

        setValue(text.slice(0, from) + insert + text.slice(to))
        requestAnimationFrame(() => {
            if (!textareaRef.current) return
            textareaRef.current.focus()
            textareaRef.current.setSelectionRange(selStart, selEnd)
        })
    }

    const onKeyDown = (e) => {
        if (!(e.ctrlKey || e.metaKey)) return
        const k = e.key.toLowerCase()
        const map = { b: 'bold', i: 'italic', k: 'link' }
        if (map[k]) {
            e.preventDefault()
            apply(map[k])
        }
    }

    return { apply, onKeyDown }
}

export function MarkdownToolbar({ apply, disabled = false }) {
    return (
        <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 rounded-t-md border border-b-0 border-gray-600 bg-gray-800 px-1.5 py-1">
            {GROUPS.map((group, gi) => (
                <div key={gi} className={`flex items-center gap-0.5 ${gi ? 'pl-1 ml-0.5 border-l border-gray-600' : ''}`}>
                    {group.map(key => {
                        const { label, icon: Icon } = MARKDOWN_ACTIONS[key]
                        return (
                            <button key={key} type="button" title={label} aria-label={label} disabled={disabled}
                                onMouseDown={e => e.preventDefault() /* keep textarea selection */}
                                onClick={() => apply(key)}
                                className="select-none rounded p-1 text-gray-400 hover:text-white hover:bg-gray-600 disabled:opacity-40">
                                <Icon sx={{ fontSize: 18 }} />
                            </button>
                        )
                    })}
                </div>
            ))}
        </div>
    )
}

const HELP_ROWS = [
    ['**bold**, _italic_, ~~strike~~, `code`', 'Text styles'],
    ['## Heading', 'Headings (# to ######)'],
    ['[text](https://...)', 'Link (opens external sites in a new tab)'],
    ['![alt](https://.../img.png)', 'Image'],
    ['<img src="https://..." width="300" align="right">', 'Sized / floated image'],
    ['<youtube url="https://youtu.be/ID?t=30"></youtube>', 'YouTube player (privacy-enhanced, optional start time)'],
    ['<vimeo url="https://vimeo.com/123456"></vimeo>', 'Vimeo player'],
    ['<video src="https://.../clip.mp4" poster="https://.../cover.jpg"></video>', 'Video file (always with controls, never autoplays)'],
    ['<audio src="https://.../track.mp3"></audio>', 'Audio player'],
    ['<iframe src="https://codepen.io/.../embed/..."></iframe>', 'Embeds from YouTube, Vimeo, Spotify, CodePen, CodeSandbox, Google Maps only'],
    ['<callout type="info|tip|warning|danger|note" title="...">', 'Highlighted box (leave blank lines around markdown inside)'],
    ['<details><summary>Title</summary> ... </details>', 'Collapsible section'],
    ['<mark>, <kbd>, <u>, <sub>, <sup>, <figure>, <figcaption>', 'Extra inline HTML'],
    ['<div align="center"> ... </div>', 'Centered block'],
    ['| a | b |  /  - [ ] task', 'Tables and task lists (GFM)'],
]

export function MarkdownHelp() {
    const [open, setOpen] = useState(false)
    return (
        <div className="mt-2 text-sm">
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
                className="select-none inline-flex items-center gap-1 text-gray-400 hover:text-white">
                <HelpOutline sx={{ fontSize: 16 }} /> {open ? 'Hide' : 'Show'} formatting guide
            </button>
            {
                open &&
                <div className="mt-2 rounded-md border border-gray-700 bg-gray-800 p-3">
                    <p className="mb-2 text-gray-400">
                        Markdown and a safe set of HTML tags are supported. Scripts, inline styles, event handlers
                        (<code className="text-green-400">onclick</code>…) and unknown embed sites are removed automatically.
                        Custom tags need a closing tag, e.g. <code className="text-green-400">&lt;youtube ...&gt;&lt;/youtube&gt;</code>.
                    </p>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <tbody>
                                {HELP_ROWS.map(([syntax, desc]) => (
                                    <tr key={syntax} className="border-t border-gray-700 align-top">
                                        <td className="py-1.5 pr-3 font-mono text-green-400 whitespace-pre-wrap break-all">{syntax}</td>
                                        <td className="py-1.5 text-gray-300">{desc}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            }
        </div>
    )
}
