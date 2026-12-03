import { useGeekContext } from "@/context/ShareModalContext";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import TimeAgo from "javascript-time-ago";
import { useEffect, useMemo, useState } from "react";
import { ArrowForward, LocalOfferOutlined, Schedule, Search, SortByAlpha, TrendingUp, Whatshot } from "@mui/icons-material";
import { buildTagStats, fetchAllArticles } from "@/util/blogData";
import { PinTagButton } from "@/components/explore/AuthorBits";

const timeAgo = new TimeAgo('en-US')
const FALLBACK_THUMBNAIL = "https://demo.plugins360.com/wp-content/uploads/2017/12/demo.png"
const SORTS = [
    { key: 'popular', label: 'Popular', icon: TrendingUp },
    { key: 'recent', label: 'Recent', icon: Schedule },
    { key: 'az', label: 'A–Z', icon: SortByAlpha },
]

function FeaturedTagCard({ tag, rank }) {
    const [thumb, setThumb] = useState(tag.latest.thumbnail || FALLBACK_THUMBNAIL)
    return (
        <Link href={`/tag/${encodeURIComponent(tag.name)}/posts`}
            className="group relative block h-48 overflow-hidden rounded-xl border border-gray-700 bg-gray-800 !no-underline shadow-lg">
            <Image src={thumb} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" quality={60} onError={() => setThumb(FALLBACK_THUMBNAIL)}
                className="object-cover opacity-40 transition duration-500 group-hover:scale-105 group-hover:opacity-30" />
            <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/70 to-transparent" />
            <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-xs font-semibold text-amber-300 backdrop-blur">
                    <Whatshot sx={{ fontSize: 14 }} /> #{rank}
                </span>
                <PinTagButton tag={tag.name} compact />
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-4 text-left">
                <h3 className="text-2xl font-extrabold text-white break-words">
                    <span className="text-green-600">#</span>{tag.name}
                </h3>
                <p className="mt-0.5 text-sm text-gray-300">
                    {tag.count} {tag.count === 1 ? 'article' : 'articles'} &middot; {tag.authors.length} {tag.authors.length === 1 ? 'author' : 'authors'}
                </p>
                <p className="mt-1 truncate text-xs text-gray-400" title={tag.latest.title}>Latest: {tag.latest.title}</p>
            </div>
        </Link>
    )
}

function TagTile({ tag, maxCount }) {
    const weight = maxCount > 1 ? (tag.count - 1) / (maxCount - 1) : 0
    return (
        <Link href={`/tag/${encodeURIComponent(tag.name)}/posts`}
            className="group flex items-center gap-3 rounded-lg border border-gray-700 bg-gray-800 p-3 !no-underline hover:border-green-600 hover:bg-gray-700/60 transition-colors">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-700 text-green-600 group-hover:bg-green-600 group-hover:text-white transition-colors">
                <LocalOfferOutlined sx={{ fontSize: 20 }} />
            </span>
            <span className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold text-white">{tag.name}</span>
                <span className="mt-1 flex items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-gray-700" aria-hidden="true">
                        <span className="block h-full rounded-full bg-green-600" style={{ width: `${Math.max(8, Math.round(weight * 100))}%` }} />
                    </span>
                    <span className="text-xs text-gray-400 tabular-nums">{tag.count}</span>
                </span>
                {tag.lastUsed && <span className="block mt-0.5 text-[11px] text-gray-400">updated {timeAgo.format(new Date(tag.lastUsed))}</span>}
            </span>
            <PinTagButton tag={tag.name} compact />
        </Link>
    )
}

function TagsExplorer({ tags = [], totalArticles = 0 }) {
    const [hostUrl, sethostUrl] = useState("https://csgeeksblog.netlify.app")
    const [hostName, sethostName] = useState("csgeeksblog.netlify.app")
    const { sidebarMinimize, userTagsShortcut } = useGeekContext()
    const [query, setQuery] = useState("")
    const [sort, setSort] = useState('popular')

    useEffect(() => {
        if (window.location.origin !== hostUrl)
            sethostUrl(window.location.origin)
        if (window.location.host !== hostName)
            sethostName(window.location.host)
    }, [])

    const byPopularity = useMemo(() => [...tags].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)), [tags])
    const featured = byPopularity.slice(0, 3)
    const maxCount = byPopularity.length ? byPopularity[0].count : 1

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase().replace(/^#/, '')
        const list = tags.filter(t => !q || t.name.toLowerCase().includes(q))
        if (sort === 'az') return list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
        if (sort === 'recent') return list.sort((a, b) => new Date(b.lastUsed) - new Date(a.lastUsed))
        return list.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    }, [tags, query, sort])

    // A–Z view is grouped by first letter with a jump bar
    const groups = useMemo(() => {
        if (sort !== 'az') return null
        const g = {}
        for (const t of visible) {
            const ch = t.name[0] ? t.name[0].toUpperCase() : '#'
            const key = /[A-Z]/.test(ch) ? ch : '#'
            ;(g[key] = g[key] || []).push(t)
        }
        return Object.entries(g).sort(([a], [b]) => (a === '#') - (b === '#') || a.localeCompare(b))
    }, [visible, sort])

    const pinned = tags.filter(t => userTagsShortcut.includes(t.name))

    return (
        <>
            <Head>
                <title>Topics | CSGeeks Blog</title>
                <meta name="description" content={`Explore ${tags.length} topics across ${totalArticles} articles on CSGeeks Blog.`} />
                <meta property="og:type" content="website" />
                <meta property="og:title" content="Explore Topics | CSGeeks Blog" />
                <meta property="og:description" content={`Explore ${tags.length} topics across ${totalArticles} articles on CSGeeks Blog.`} />
                <meta property="og:url" content={`${hostUrl}/posts/tags`} />
                <meta property="og:site_name" content={`${hostName}`} />
                <meta property="og:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content="Explore Topics | CSGeeks Blog" />
                <meta name="twitter:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
            </Head>
            <div className={`main-container ${sidebarMinimize ? 'main-container-minimized' : ''}`}>
                <section className={`posts-sections ${sidebarMinimize ? 'sidebar-minimized-posts-sections' : ''}`}>
                    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:py-12 pb-32 text-left">
                        <header className="relative overflow-hidden rounded-2xl border border-gray-700 bg-gradient-to-br from-gray-800 via-gray-800 to-green-900/40 px-6 py-8 sm:px-10 sm:py-10">
                            <LocalOfferOutlined aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-10 rotate-12 text-green-600/10" sx={{ fontSize: 220 }} />
                            <p className="text-sm font-semibold uppercase tracking-widest text-green-600">Explore</p>
                            <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold text-white">Topics</h1>
                            <p className="mt-2 max-w-xl text-gray-400">
                                Browse every topic covered on the blog. Pin the ones you love and they&apos;ll stay one click away in your sidebar.
                            </p>
                            <dl className="mt-6 flex flex-wrap gap-6">
                                <div><dt className="text-xs uppercase tracking-wide text-gray-400">Topics</dt><dd className="text-2xl font-bold text-white tabular-nums">{tags.length}</dd></div>
                                <div><dt className="text-xs uppercase tracking-wide text-gray-400">Articles</dt><dd className="text-2xl font-bold text-white tabular-nums">{totalArticles}</dd></div>
                                <div><dt className="text-xs uppercase tracking-wide text-gray-400">Pinned by you</dt><dd className="text-2xl font-bold text-white tabular-nums">{pinned.length}</dd></div>
                            </dl>
                        </header>

                        {
                            tags.length === 0 ?
                                <div className="mt-10 rounded-xl border border-dashed border-gray-600 p-12 text-center">
                                    <p className="text-lg font-semibold text-white">No topics yet</p>
                                    <p className="mt-1 text-gray-400">Topics appear here as soon as articles are published.</p>
                                    <Link href="/posts" className="mt-4 inline-block rounded-md bg-green-600 px-4 py-2 !text-white !no-underline hover:bg-green-400">Browse articles</Link>
                                </div>
                                :
                                <>
                                    {
                                        featured.length > 0 && !query &&
                                        <section className="mt-10" aria-labelledby="trending-heading">
                                            <h2 id="trending-heading" className="mb-4 flex items-center gap-2 text-xl font-bold text-white">
                                                <Whatshot className="text-amber-400" /> Trending topics
                                            </h2>
                                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                                {featured.map((t, i) => <FeaturedTagCard key={t.name} tag={t} rank={i + 1} />)}
                                            </div>
                                        </section>
                                    }

                                    {
                                        pinned.length > 0 && !query &&
                                        <section className="mt-10" aria-labelledby="pinned-heading">
                                            <h2 id="pinned-heading" className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">Your pinned topics</h2>
                                            <div className="flex flex-wrap gap-2">
                                                {pinned.map(t => (
                                                    <Link key={t.name} href={`/tag/${encodeURIComponent(t.name)}/posts`}
                                                        className="rounded-full bg-green-600/20 px-3 py-1 text-sm font-medium !text-green-400 !no-underline hover:bg-green-600 hover:!text-white">
                                                        #{t.name} <span className="opacity-70">{t.count}</span>
                                                    </Link>
                                                ))}
                                            </div>
                                        </section>
                                    }

                                    <section className="mt-10" aria-labelledby="all-heading">
                                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                            <h2 id="all-heading" className="text-xl font-bold text-white">All topics</h2>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <label className="relative">
                                                    <span className="sr-only">Filter topics</span>
                                                    <Search fontSize="small" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                                    <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a topic..."
                                                        className="w-56 max-w-full rounded-md border border-gray-600 bg-gray-700 py-1.5 pl-9 pr-3 text-sm text-white placeholder-gray-400 focus:border-green-600 focus:outline-none" />
                                                </label>
                                                <div role="radiogroup" aria-label="Sort topics" className="inline-flex rounded-md bg-gray-800 p-0.5">
                                                    {SORTS.map(({ key, label, icon: Icon }) => (
                                                        <button key={key} type="button" role="radio" aria-checked={sort === key} onClick={() => setSort(key)}
                                                            className={`select-none inline-flex items-center gap-1 rounded px-2.5 py-1 text-sm ${sort === key ? 'bg-gray-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                                                            <Icon sx={{ fontSize: 16 }} /> {label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {
                                            visible.length === 0 ?
                                                <p className="rounded-lg border border-dashed border-gray-600 p-8 text-center text-gray-400">No topic matches &ldquo;{query}&rdquo;.</p>
                                                : groups ?
                                                    <>
                                                        <nav aria-label="Jump to letter" className="sticky top-0 z-[1] -mx-1 mb-4 flex flex-wrap gap-1 bg-gray-900/90 px-1 py-2 backdrop-blur">
                                                            {groups.map(([letter]) => (
                                                                <a key={letter} href={`#letter-${letter === '#' ? 'other' : letter}`}
                                                                    className="inline-flex h-7 w-7 items-center justify-center rounded text-sm font-semibold !text-gray-300 !no-underline hover:bg-green-600 hover:!text-white">{letter}</a>
                                                            ))}
                                                        </nav>
                                                        <div className="space-y-8">
                                                            {groups.map(([letter, list]) => (
                                                                <div key={letter} id={`letter-${letter === '#' ? 'other' : letter}`} className="scroll-mt-14">
                                                                    <h3 className="mb-2 border-b border-gray-700 pb-1 text-lg font-bold text-green-600">{letter}</h3>
                                                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                                                        {list.map(t => <TagTile key={t.name} tag={t} maxCount={maxCount} />)}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </>
                                                    :
                                                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                                        {visible.map(t => <TagTile key={t.name} tag={t} maxCount={maxCount} />)}
                                                    </div>
                                        }
                                    </section>

                                    <div className="mt-12 flex justify-center">
                                        <Link href="/posts/authors" className="inline-flex items-center gap-1 rounded-full border border-gray-700 px-4 py-2 text-sm !text-gray-300 !no-underline hover:border-green-600 hover:!text-white">
                                            Meet the authors behind these topics <ArrowForward sx={{ fontSize: 16 }} />
                                        </Link>
                                    </div>
                                </>
                        }
                    </div>
                </section>
            </div>
        </>
    );
}

export default TagsExplorer;

export const getStaticProps = async () => {
    const articles = await fetchAllArticles()
    return {
        props: { tags: buildTagStats(articles), totalArticles: articles.length },
        revalidate: 60,
    }
}
