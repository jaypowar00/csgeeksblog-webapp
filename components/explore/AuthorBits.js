import { Facebook, GitHub, Instagram, Language, LinkedIn, PushPin, PushPinOutlined, Twitter, YouTube } from "@mui/icons-material";
import { toast } from "react-hot-toast";
import { useGeekContext } from "@/context/ShareModalContext";
import { toggleSidebarTag } from "@/util/blogData";

const GRADIENTS = [
    'from-green-600 to-teal-500', 'from-violet-500 to-fuchsia-500', 'from-sky-500 to-indigo-500',
    'from-amber-500 to-red-500', 'from-pink-500 to-rose-500', 'from-emerald-500 to-lime-500',
]

const hash = (s = "") => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export const initialsOf = (name = "") => {
    const parts = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean)
    if (parts.length === 0) return '?'
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** Photo when the profile has one, otherwise coloured initials (stable per name). */
export function AuthorAvatar({ name = "", realName = "", photo = "", size = "md" }) {
    const sizes = { sm: 'w-8 h-8 text-xs', md: 'w-14 h-14 text-lg', lg: 'w-24 h-24 sm:w-28 sm:h-28 text-3xl' }
    const cls = `${sizes[size] || sizes.md} shrink-0 rounded-full select-none`
    if (photo && /^https?:\/\//.test(photo))
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={photo} alt={`${name}'s profile picture`} className={`${cls} object-cover ring-2 ring-gray-700`} loading="lazy" />
    return (
        <span aria-hidden="true" className={`${cls} inline-flex items-center justify-center font-bold text-white bg-gradient-to-br ${GRADIENTS[hash(name) % GRADIENTS.length]} ring-2 ring-gray-700`}>
            {initialsOf(realName || name)}
        </span>
    )
}

const SOCIAL_ICONS = { instagram: Instagram, twitter: Twitter, x: Twitter, github: GitHub, linkedin: LinkedIn, youtube: YouTube, facebook: Facebook }

export function SocialLinks({ social = [], size = 20 }) {
    if (!social.length) return <></>
    return (
        <ul className="flex flex-wrap items-center gap-1">
            {social.map(s => {
                const Icon = SOCIAL_ICONS[s.name.toLowerCase()] || Language
                return (
                    <li key={s.url}>
                        <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" title={s.name} aria-label={s.name}
                            onClick={e => e.stopPropagation()}
                            className="inline-flex rounded-full p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 transition-colors">
                            <Icon sx={{ fontSize: size }} />
                        </a>
                    </li>
                )
            })}
        </ul>
    )
}

/** Pin / unpin a tag as a sidebar shortcut (same feature as the tag double-click modal). */
export function PinTagButton({ tag, compact = false }) {
    const ctx = useGeekContext()
    const pinned = ctx.userTagsShortcut.includes(tag)
    const onClick = (e) => {
        e.preventDefault()
        e.stopPropagation()
        const added = toggleSidebarTag(tag, ctx)
        toast.success(added ? `"${tag}" pinned to sidebar` : `"${tag}" removed from sidebar`, { id: `pin_${tag}` })
    }
    const label = pinned ? `Unpin "${tag}" from sidebar` : `Pin "${tag}" to sidebar`
    return (
        <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={pinned}
            className={`select-none inline-flex items-center gap-1 rounded-full transition-colors ${compact ? 'p-1.5' : 'px-3 py-1.5 text-sm'} ${pinned ? 'bg-green-600 text-white hover:bg-green-400 hover:text-black' : 'bg-gray-700 text-gray-300 hover:bg-gray-600 hover:text-white'}`}>
            {pinned ? <PushPin sx={{ fontSize: 16 }} /> : <PushPinOutlined sx={{ fontSize: 16 }} />}
            {!compact && (pinned ? 'Pinned' : 'Pin to sidebar')}
        </button>
    )
}
