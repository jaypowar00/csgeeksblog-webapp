import axios from "axios";

/*
 * Data helpers for the Tags / Authors explorer pages.
 * Everything is derived from the existing public endpoints:
 *   GET /blog/posts            -> all articles (no content)
 *   GET /blog/posts?author=x   -> articles of one author
 *   GET /blog/author?name=x    -> author profile (rname, bio, social)
 * The backend has no "list authors" or "tag counts" endpoint, so those are
 * computed here from the article list.
 */

const API = process.env.NEXT_PUBLIC_CSGEEKS_API

export async function fetchAllArticles() {
    try {
        const res = await axios.get(`${API}/blog/posts?orderby=created&order=desc`, { timeout: 60000 })
        return res.data.success && Array.isArray(res.data.articles) ? res.data.articles.filter(Boolean) : []
    } catch (e) {
        console.log(`fetchAllArticles: ${e.message}`)
        return []
    }
}

export async function fetchAuthorArticles(name) {
    try {
        const res = await axios.get(`${API}/blog/posts?orderby=created&order=desc&author=${encodeURIComponent(name)}`, { timeout: 60000 })
        return res.data.success && Array.isArray(res.data.articles) ? res.data.articles.filter(Boolean) : []
    } catch (e) {
        console.log(`fetchAuthorArticles: ${e.message}`)
        return []
    }
}

/** Public author profile. Only fields that are meant to be public are kept (no e-mail). */
export async function fetchAuthorProfile(name) {
    try {
        const res = await axios.get(`${API}/blog/author?name=${encodeURIComponent(name)}`, { timeout: 60000 })
        if (!res.data.success || !res.data.author) return null
        const a = res.data.author
        return {
            name: a.name || name,
            rname: a.rname || "",
            bio: a.bio || "",
            profile_photo: a.profile_photo || "",
            social: Array.isArray(a.social)
                ? a.social.filter(s => s && s.url && /^https?:\/\//i.test(s.url)).map(s => ({ name: String(s.name || ''), url: s.url }))
                : [],
        }
    } catch (e) {
        console.log(`fetchAuthorProfile: ${e.message}`)
        return null
    }
}

const byNewest = (a, b) => new Date(b.created) - new Date(a.created)

const lean = (a) => ({
    _id: a._id, title: a.title || "", thumbnail: a.thumbnail || "", created: a.created || null,
    author: a.author || "", tags: a.tags || [], description: a.description || "",
})

/** [{ name, count, latest: {...article}, authors: [..], lastUsed }] */
export function buildTagStats(articles) {
    const map = new Map()
    for (const a of [...articles].sort(byNewest)) {
        for (const raw of a.tags || []) {
            const tag = String(raw || '').trim()
            if (!tag) continue
            if (!map.has(tag)) map.set(tag, { name: tag, count: 0, latest: lean(a), lastUsed: a.created || null, authors: new Set() })
            const t = map.get(tag)
            t.count++
            if (a.author) t.authors.add(a.author)
        }
    }
    return [...map.values()].map(t => ({ ...t, authors: [...t.authors] }))
}

/** [{ name, count, latest, first, tags: [{name,count}] }] */
export function buildAuthorStats(articles) {
    const map = new Map()
    for (const a of [...articles].sort(byNewest)) {
        const name = a.author
        if (!name) continue
        if (!map.has(name)) map.set(name, { name, count: 0, latest: lean(a), first: a.created || null, tagCounts: {} })
        const s = map.get(name)
        s.count++
        s.first = a.created || s.first
        for (const t of a.tags || []) if (t) s.tagCounts[t] = (s.tagCounts[t] || 0) + 1
    }
    return [...map.values()].map(({ tagCounts, ...s }) => ({
        ...s,
        tags: Object.entries(tagCounts).map(([name, count]) => ({ name, count })).sort((x, y) => y.count - x.count || x.name.localeCompare(y.name)),
    }))
}

/** Toggle a tag in the sidebar shortcuts (same storage the existing tag modal uses). */
export function toggleSidebarTag(tag, { userTagsShortcut, setUserTagsShortcut, sidebarMinimize, setSidebarMinimize }) {
    const list = [...userTagsShortcut]
    const idx = list.indexOf(tag)
    const added = idx === -1
    if (added) list.push(tag)
    else list.splice(idx, 1)
    localStorage.setItem('user.tags', list.join(','))
    setUserTagsShortcut(list)
    // existing trick used by the app to make the sidebar re-measure itself
    // (keeps the user's minimized/expanded choice)
    setSidebarMinimize(!sidebarMinimize)
    setTimeout(() => setSidebarMinimize(sidebarMinimize), 1)
    return added
}
