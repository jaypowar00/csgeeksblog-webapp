import { useGeekContext } from "@/context/ShareModalContext";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import { ArrowBack, ArticleOutlined, CalendarMonthOutlined, Close, LocalOfferOutlined, Schedule, Search } from "@mui/icons-material";
import PostArticleItem from "@/components/PostArticleItem";
import { AuthorAvatar, SocialLinks } from "@/components/explore/AuthorBits";
import { buildAuthorStats, fetchAllArticles, fetchAuthorArticles, fetchAuthorProfile } from "@/util/blogData";

const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—'

function AuthorProfilePage({ profile, articles = [], authorName = "" }) {
    const router = useRouter()
    const [hostUrl, sethostUrl] = useState("https://csgeeksblog.netlify.app")
    const [hostName, sethostName] = useState("csgeeksblog.netlify.app")
    const { sidebarMinimize } = useGeekContext()
    const [activeTag, setActiveTag] = useState(null)
    const [query, setQuery] = useState("")
    const [order, setOrder] = useState('newest')

    useEffect(() => {
        if (window.location.origin !== hostUrl)
            sethostUrl(window.location.origin)
        if (window.location.host !== hostName)
            sethostName(window.location.host)
    }, [])

    // reset filters when navigating between authors
    useEffect(() => { setActiveTag(null); setQuery("") }, [authorName])

    const stats = useMemo(() => buildAuthorStats(articles)[0] || { count: 0, tags: [], latest: null, first: null }, [articles])

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase()
        const list = articles.filter(a =>
            (!activeTag || (a.tags || []).includes(activeTag)) &&
            (!q || [a.title, a.description].some(v => v && v.toLowerCase().includes(q))))
        return list.sort((a, b) => order === 'newest' ? new Date(b.created) - new Date(a.created) : new Date(a.created) - new Date(b.created))
    }, [articles, activeTag, query, order])

    if (router.isFallback) {
        return (
            <div className={`main-container ${sidebarMinimize ? 'main-container-minimized' : ''}`}>
                <section className={`posts-sections ${sidebarMinimize ? 'sidebar-minimized-posts-sections' : ''}`}>
                    <div className="mx-auto max-w-6xl px-4 py-12 animate-pulse">
                        <div className="h-48 rounded-2xl bg-gray-800" />
                        <div className="mt-8 grid gap-8 lg:grid-cols-2">
                            <div className="h-72 rounded-lg bg-gray-800" /><div className="h-72 rounded-lg bg-gray-800" />
                        </div>
                    </div>
                </section>
            </div>
        )
    }

    const displayName = profile?.rname || authorName
    const maxTag = stats.tags.length ? stats.tags[0].count : 1

    return (
        <>
            <Head>
                <title>{`${displayName} (@${authorName}) | CSGeeks Blog`}</title>
                <meta name="description" content={profile?.bio ? profile.bio.substring(0, 160) : `Articles written by ${displayName} on CSGeeks Blog.`} />
                <meta property="og:type" content="profile" />
                <meta property="og:title" content={`${displayName} | CSGeeks Blog`} />
                <meta property="og:description" content={`${stats.count} articles by ${displayName} on CSGeeks Blog.`} />
                <meta property="og:url" content={`${hostUrl}/posts/authors/${encodeURIComponent(authorName)}`} />
                <meta property="og:site_name" content={`${hostName}`} />
                <meta property="og:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content={`${displayName} | CSGeeks Blog`} />
                <meta name="twitter:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
            </Head>
            <div className={`main-container ${sidebarMinimize ? 'main-container-minimized' : ''}`}>
                <section className={`posts-sections ${sidebarMinimize ? 'sidebar-minimized-posts-sections' : ''}`}>
                    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:py-12 pb-32 text-left">
                        <Link href="/posts/authors" className="inline-flex items-center gap-1 text-sm !text-gray-400 hover:!text-white !no-underline">
                            <ArrowBack fontSize="small" /> All authors
                        </Link>

                        <header className="mt-3 overflow-hidden rounded-2xl border border-gray-700 bg-gray-800">
                            <div className="h-24 sm:h-32 bg-gradient-to-r from-green-900/60 via-gray-800 to-violet-900/50" aria-hidden="true" />
                            <div className="px-6 pb-6 sm:px-8">
                                <div className="-mt-12 sm:-mt-14 flex flex-wrap items-end justify-between gap-4">
                                    <AuthorAvatar name={authorName} realName={profile?.rname} photo={profile?.profile_photo} size="lg" />
                                    <SocialLinks social={profile?.social || []} size={22} />
                                </div>
                                <h1 className="mt-4 text-3xl font-extrabold text-white">{displayName}</h1>
                                <p className="text-green-600">@{authorName}</p>
                                {profile?.bio && <p className="mt-3 max-w-2xl whitespace-pre-line text-gray-300">{profile.bio}</p>}

                                <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    {[
                                        { icon: ArticleOutlined, label: 'Articles', value: stats.count },
                                        { icon: LocalOfferOutlined, label: 'Topics', value: stats.tags.length },
                                        { icon: CalendarMonthOutlined, label: 'Writing since', value: fmtDate(stats.first) },
                                        { icon: Schedule, label: 'Latest article', value: fmtDate(stats.latest?.created) },
                                    ].map(({ icon: Icon, label, value }) => (
                                        <div key={label} className="rounded-lg bg-gray-900/60 p-3">
                                            <dt className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-gray-400"><Icon sx={{ fontSize: 14 }} /> {label}</dt>
                                            <dd className="mt-1 text-lg font-bold text-white tabular-nums">{value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        </header>

                        <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
                            <aside aria-labelledby="topics-heading" className="lg:sticky lg:top-6 lg:self-start">
                                <h2 id="topics-heading" className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">Writes about</h2>
                                {
                                    stats.tags.length === 0 ? <p className="text-sm text-gray-400">No topics yet.</p> :
                                        <ul className="space-y-1">
                                            {stats.tags.map(t => {
                                                const active = activeTag === t.name
                                                return (
                                                    <li key={t.name}>
                                                        <button type="button" onClick={() => setActiveTag(active ? null : t.name)} aria-pressed={active}
                                                            className={`group w-full rounded-md px-2.5 py-1.5 text-left text-sm transition-colors ${active ? 'bg-green-600 text-white' : 'text-gray-300 hover:bg-gray-800'}`}>
                                                            <span className="flex items-center justify-between gap-2">
                                                                <span className="truncate">#{t.name}</span>
                                                                <span className={`text-xs tabular-nums ${active ? 'text-white' : 'text-gray-400'}`}>{t.count}</span>
                                                            </span>
                                                            <span className={`mt-1 block h-1 overflow-hidden rounded-full ${active ? 'bg-green-400/40' : 'bg-gray-700'}`} aria-hidden="true">
                                                                <span className={`block h-full rounded-full ${active ? 'bg-white' : 'bg-green-600'}`} style={{ width: `${Math.max(8, Math.round((t.count / maxTag) * 100))}%` }} />
                                                            </span>
                                                        </button>
                                                    </li>
                                                )
                                            })}
                                        </ul>
                                }
                            </aside>

                            <div className="min-w-0">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="text-xl font-bold text-white">
                                        {activeTag ? <>Articles on <span className="text-green-600">#{activeTag}</span></> : 'All articles'}
                                        <span className="ml-2 text-base font-normal text-gray-400">({visible.length})</span>
                                    </h2>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="relative">
                                            <span className="sr-only">Search this author&apos;s articles</span>
                                            <Search fontSize="small" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search articles..."
                                                className="w-52 max-w-full rounded-md border border-gray-600 bg-gray-700 py-1.5 pl-9 pr-3 text-sm text-white placeholder-gray-400 focus:border-green-600 focus:outline-none" />
                                        </label>
                                        <select value={order} onChange={e => setOrder(e.target.value)} aria-label="Order articles"
                                            className="cursor-pointer rounded-md border border-gray-600 bg-gray-700 px-2 py-1.5 text-sm text-white focus:border-green-600 focus:outline-none">
                                            <option value="newest">Newest first</option>
                                            <option value="oldest">Oldest first</option>
                                        </select>
                                    </div>
                                </div>
                                {
                                    activeTag &&
                                    <button type="button" onClick={() => setActiveTag(null)}
                                        className="mb-4 inline-flex items-center gap-1 rounded-full bg-gray-700 px-3 py-1 text-sm text-gray-200 hover:bg-gray-600">
                                        #{activeTag} <Close sx={{ fontSize: 14 }} />
                                    </button>
                                }
                                {
                                    visible.length === 0 ?
                                        <p className="rounded-lg border border-dashed border-gray-600 p-8 text-center text-gray-400">
                                            {articles.length === 0 ? `${displayName} hasn't published anything yet.` : 'No articles match these filters.'}
                                        </p>
                                        :
                                        <div className="grid gap-6 xl:grid-cols-2">
                                            {visible.map(article => (
                                                <PostArticleItem key={article._id}
                                                    id={article._id} author={article.author} title={article.title}
                                                    description={article.description || ""} created={article.created}
                                                    tags={article.tags || []} thumbnail={article.thumbnail} />
                                            ))}
                                        </div>
                                }
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        </>
    );
}

export default AuthorProfilePage;

export async function getStaticPaths() {
    const articles = await fetchAllArticles()
    const names = [...new Set(articles.map(a => a.author).filter(Boolean))]
    return {
        paths: names.map(authorName => ({ params: { authorName } })),
        fallback: true,
    }
}

export const getStaticProps = async ({ params }) => {
    const authorName = String(params.authorName || '')
    const [profile, articles] = await Promise.all([fetchAuthorProfile(authorName), fetchAuthorArticles(authorName)])
    if (!profile && articles.length === 0)
        return { notFound: true, revalidate: 60 }
    return {
        props: { profile, articles, authorName },
        revalidate: 120,
    }
}
