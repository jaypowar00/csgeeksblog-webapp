import { ReactMarkdown } from "react-markdown/lib/react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";

/*
 * Single markdown renderer used by the public article page AND the admin
 * previews, so what an admin previews is exactly what readers get.
 *
 * Pipeline:  markdown (+GFM) -> raw HTML parsed (rehype-raw)
 *            -> sanitized against an allowlist (rehype-sanitize)
 *            -> React components below (embeds re-validated again)
 *
 * Never allowed: <script>, <style>, event handlers (onclick...), style="",
 * javascript:/data: urls, forms, objects, or iframes from unknown hosts.
 */

const SAFE_URL = /^https?:\/\//i

// Hosts whose embeddable players may be used in <iframe src="...">
const IFRAME_ALLOWLIST = [
    { host: /^(www\.)?youtube(-nocookie)?\.com$/, path: /^\/embed\// },
    { host: /^player\.vimeo\.com$/, path: /^\/video\// },
    { host: /^open\.spotify\.com$/, path: /^\/embed\// },
    { host: /^codepen\.io$/, path: /\/embed\// },
    { host: /^codesandbox\.io$/, path: /^\/embed\// },
    { host: /^(www\.)?google\.com$/, path: /^\/maps\/embed/ },
]

const CALLOUTS = {
    info: { icon: "ℹ️", label: "Info" },
    tip: { icon: "💡", label: "Tip" },
    warning: { icon: "⚠️", label: "Warning" },
    danger: { icon: "⛔", label: "Danger" },
    note: { icon: "📝", label: "Note" },
}

export const articleSanitizeSchema = {
    ...defaultSchema,
    tagNames: [
        ...defaultSchema.tagNames,
        'u', 'center', 'video', 'audio', 'source', 'iframe',
        // custom CSGeeks tags
        'youtube', 'vimeo', 'callout',
    ],
    attributes: {
        ...defaultSchema.attributes,
        code: [...(defaultSchema.attributes.code || []), ['className', /^language-[\w-]+$/]],
        img: [...defaultSchema.attributes.img, 'loading'],
        video: ['src', 'poster', 'controls', 'loop', 'muted', 'playsInline', 'preload'],
        audio: ['src', 'controls', 'loop', 'preload'],
        source: ['src', 'type'],
        iframe: ['src', 'allowFullScreen'],
        youtube: ['url', 'start'],
        vimeo: ['url'],
        callout: [['type', ...Object.keys(CALLOUTS)], 'title'],
    },
    protocols: {
        ...defaultSchema.protocols,
        src: ['https', 'http'],
        poster: ['https', 'http'],
        url: ['https', 'http'],
    },
}

const youTubeId = (value = "") => {
    const v = String(value).trim()
    if (/^[\w-]{11}$/.test(v)) return v
    const m = v.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)
    return m ? m[1] : null
}

const youTubeStart = (url = "", start) => {
    if (start && /^\d+$/.test(String(start))) return Number(start)
    const m = String(url).match(/[?&](?:t|start)=(\d+)/)
    return m ? Number(m[1]) : 0
}

const vimeoId = (value = "") => {
    const m = String(value).trim().match(/^(?:https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?)?(\d{5,12})/)
    return m ? m[1] : null
}

const isAllowedIframe = (src) => {
    try {
        const u = new URL(src)
        if (u.protocol !== 'https:') return false
        return IFRAME_ALLOWLIST.some(rule => rule.host.test(u.hostname) && rule.path.test(u.pathname))
    } catch (e) {
        return false
    }
}

function Frame({ src, title }) {
    return (
        <div className="md-embed">
            <iframe src={src} title={title || "Embedded content"} loading="lazy" allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />
        </div>
    )
}

function BlockedEmbed({ reason }) {
    return <div className="md-blocked">Embed not shown: {reason}</div>
}

const components = {
    // paragraphs stay as <div> (as before) so block embeds never end up inside <p>
    p: ({ node, ...props }) => <div className="md-p" {...props} />,
    a: ({ node, href = "", children, ...props }) => {
        const external = SAFE_URL.test(href)
        return <a href={href} {...props} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>
    },
    img: ({ node, src, alt, ...props }) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt || ""} loading="lazy" {...props} />
    ),
    table: ({ node, ...props }) => <div className="md-table-wrap"><table {...props} /></div>,
    iframe: ({ node, src, title }) =>
        isAllowedIframe(src) ? <Frame src={src} title={title} /> : <BlockedEmbed reason="this site is not on the embed allowlist" />,
    video: ({ node, src, poster, loop, muted, children }) => (
        <video className="md-video" src={src} poster={poster} loop={loop} muted={muted} controls playsInline preload="metadata">
            {children}
        </video>
    ),
    audio: ({ node, src, loop, children }) => (
        <audio className="md-audio" src={src} loop={loop} controls preload="metadata">{children}</audio>
    ),
    youtube: ({ node, url, start }) => {
        const id = youTubeId(url)
        if (!id) return <BlockedEmbed reason="invalid YouTube link" />
        const s = youTubeStart(url, start)
        return <Frame src={`https://www.youtube-nocookie.com/embed/${id}${s ? `?start=${s}` : ''}`} title="YouTube video" />
    },
    vimeo: ({ node, url }) => {
        const id = vimeoId(url)
        if (!id) return <BlockedEmbed reason="invalid Vimeo link" />
        return <Frame src={`https://player.vimeo.com/video/${id}`} title="Vimeo video" />
    },
    callout: ({ node, type, title, children }) => {
        const kind = CALLOUTS[type] ? type : 'note'
        return (
            <aside className={`md-callout md-callout-${kind}`}>
                <div className="md-callout-title"><span aria-hidden="true">{CALLOUTS[kind].icon}</span> {title || CALLOUTS[kind].label}</div>
                <div>{children}</div>
            </aside>
        )
    },
    center: ({ node, ...props }) => <div className="md-center" {...props} />,
}

function ArticleMarkdown({ children, className = "" }) {
    return (
        <ReactMarkdown
            className={`markdown-area ${className}`}
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw, [rehypeSanitize, articleSanitizeSchema]]}
            components={components}>
            {children || ""}
        </ReactMarkdown>
    )
}

export default ArticleMarkdown;
