import { useGeekContext } from "@/context/ShareModalContext";
import Head from "next/head";
import Link from "next/link";
import TimeAgo from "javascript-time-ago";
import { useEffect, useMemo, useState } from "react";
import { ArrowForward, PeopleAltOutlined, Schedule, Search, SortByAlpha, TrendingUp } from "@mui/icons-material";
import { buildAuthorStats, fetchAllArticles, fetchAuthorProfile } from "@/util/blogData";
import { AuthorAvatar, SocialLinks } from "@/components/explore/AuthorBits";

const timeAgo = new TimeAgo('en-US')
const SORTS = [
    { key: 'articles', label: 'Most articles', icon: TrendingUp },
    { key: 'recent', label: 'Recently active', icon: Schedule },
    { key: 'az', label: 'A–Z', icon: SortByAlpha },
]

function AuthorCard({ author }) {
    const href = `/posts/authors/${encodeURIComponent(author.name)}`
    const bio = author.profile?.bio || ""
    return (
        <article className="group relative flex flex-col rounded-xl border border-gray-700 bg-gray-800 p-5 text-left shadow-md transition hover:-translate-y-0.5 hover:border-green-600 hover:shadow-xl">
            <div className="flex items-center gap-4">
                <AuthorAvatar name={author.name} realName={author.profile?.rname} photo={author.profile?.profile_photo} />
                <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold text-white">
                        {/* stretched link: whole card is clickable, social links stay usable above it */}
                        <Link href={href} className="!text-white !no-underline after:absolute after:inset-0 after:content-['']">
                            {author.profile?.rname || author.name}
                        </Link>
                    </h2>
                    <p className="truncate text-sm text-green-600">@{author.name}</p>
                </div>
            </div>

            <p className="mt-4 min-h-[3rem] whitespace-pre-line text-sm text-gray-400">
                {bio ? `${bio.substring(0, 140)}${bio.length > 140 ? '…' : ''}` : 'Writes about tech on CSGeeks.'}
            </p>

            <dl className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-gray-900/60 p-3 text-center">
                <div><dt className="text-[11px] uppercase tracking-wide text-gray-400">Articles</dt><dd className="font-bold text-white tabular-nums">{author.count}</dd></div>
                <div><dt className="text-[11px] uppercase tracking-wide text-gray-400">Topics</dt><dd className="font-bold text-white tabular-nums">{author.tags.length}</dd></div>
                <div><dt className="text-[11px] uppercase tracking-wide text-gray-400">Active</dt><dd className="truncate text-sm font-semibold text-white">{author.latest?.created ? timeAgo.format(new Date(author.latest.created), 'mini') : '—'}</dd></div>
            </dl>

            {
                author.tags.length > 0 &&
                <div className="mt-4 flex flex-wrap gap-1.5">
                    {author.tags.slice(0, 4).map(t => (
                        <span key={t.name} className="rounded-2xl bg-gray-700 px-2 py-0.5 text-xs text-green-600">{t.name}</span>
                    ))}
                    {author.tags.length > 4 && <span className="px-1 py-0.5 text-xs text-gray-400">+{author.tags.length - 4}</span>}
                </div>
            }

            {
                author.latest &&
                <p className="mt-4 truncate border-t border-gray-700 pt-3 text-xs text-gray-400" title={author.latest.title}>
                    Latest: <span className="text-gray-200">{author.latest.title}</span>
                </p>
            }

            <div className="relative z-[1] mt-auto flex items-center justify-between pt-4">
                <SocialLinks social={author.profile?.social || []} size={18} />
                <span className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-green-600 group-hover:text-green-400">
                    View profile <ArrowForward sx={{ fontSize: 16 }} />
                </span>
            </div>
        </article>
    )
}

function AuthorsPage({ authors = [], totalArticles = 0 }) {
    const [hostUrl, sethostUrl] = useState("https://csgeeksblog.netlify.app")
    const [hostName, sethostName] = useState("csgeeksblog.netlify.app")
    const { sidebarMinimize } = useGeekContext()
    const [query, setQuery] = useState("")
    const [sort, setSort] = useState('articles')

    useEffect(() => {
        if (window.location.origin !== hostUrl)
            sethostUrl(window.location.origin)
        if (window.location.host !== hostName)
            sethostName(window.location.host)
    }, [])

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase().replace(/^@/, '')
        const list = authors.filter(a => !q || [a.name, a.profile?.rname, a.profile?.bio, ...a.tags.map(t => t.name)]
            .some(v => v && v.toLowerCase().includes(q)))
        if (sort === 'az') return list.sort((a, b) => (a.profile?.rname || a.name).localeCompare(b.profile?.rname || b.name))
        if (sort === 'recent') return list.sort((a, b) => new Date(b.latest?.created) - new Date(a.latest?.created))
        return list.sort((a, b) => b.count - a.count)
    }, [authors, query, sort])

    const totalTopics = useMemo(() => new Set(authors.flatMap(a => a.tags.map(t => t.name))).size, [authors])

    return (
        <>
            <Head>
                <title>Authors | CSGeeks Blog</title>
                <meta name="description" content={`Meet the ${authors.length} authors writing on CSGeeks Blog.`} />
                <meta property="og:type" content="website" />
                <meta property="og:title" content="Authors | CSGeeks Blog" />
                <meta property="og:description" content={`Meet the ${authors.length} authors writing on CSGeeks Blog.`} />
                <meta property="og:url" content={`${hostUrl}/posts/authors`} />
                <meta property="og:site_name" content={`${hostName}`} />
                <meta property="og:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
                <meta name="twitter:card" content="summary_large_image" />
                <meta name="twitter:title" content="Authors | CSGeeks Blog" />
                <meta name="twitter:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
            </Head>
            <div className={`main-container ${sidebarMinimize ? 'main-container-minimized' : ''}`}>
                <section className={`posts-sections ${sidebarMinimize ? 'sidebar-minimized-posts-sections' : ''}`}>
                    <div className="mx-auto w-full max-w-6xl px-4 py-8 lg:py-12 pb-32 text-left">
                        <header className="relative overflow-hidden rounded-2xl border border-gray-700 bg-gradient-to-br from-gray-800 via-gray-800 to-violet-900/40 px-6 py-8 sm:px-10 sm:py-10">
                            <PeopleAltOutlined aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-10 text-violet-400/10" sx={{ fontSize: 220 }} />
                            <p className="text-sm font-semibold uppercase tracking-widest text-violet-400">The people</p>
                            <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold text-white">Authors</h1>
                            <p className="mt-2 max-w-xl text-gray-400">
                                The geeks behind every article. Open a profile to see everything they&apos;ve written, filtered by topic.
                            </p>
                            <dl className="mt-6 flex flex-wrap gap-6">
                                <div><dt className="text-xs uppercase tracking-wide text-gray-400">Authors</dt><dd className="text-2xl font-bold text-white tabular-nums">{authors.length}</dd></div>
                                <div><dt className="text-xs uppercase tracking-wide text-gray-400">Articles</dt><dd className="text-2xl font-bold text-white tabular-nums">{totalArticles}</dd></div>
                                <div><dt className="text-xs uppercase tracking-wide text-gray-400">Topics covered</dt><dd className="text-2xl font-bold text-white tabular-nums">{totalTopics}</dd></div>
                            </dl>
                        </header>

                        {
                            authors.length === 0 ?
                                <div className="mt-10 rounded-xl border border-dashed border-gray-600 p-12 text-center">
                                    <p className="text-lg font-semibold text-white">No authors yet</p>
                                    <p className="mt-1 text-gray-400">Authors show up here once they publish their first article.</p>
                                </div>
                                :
                                <>
                                    <div className="mt-10 mb-4 flex flex-wrap items-center justify-between gap-3">
                                        <label className="relative">
                                            <span className="sr-only">Search authors</span>
                                            <Search fontSize="small" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                            <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, bio or topic..."
                                                className="w-72 max-w-full rounded-md border border-gray-600 bg-gray-700 py-1.5 pl-9 pr-3 text-sm text-white placeholder-gray-400 focus:border-green-600 focus:outline-none" />
                                        </label>
                                        <div role="radiogroup" aria-label="Sort authors" className="inline-flex flex-wrap rounded-md bg-gray-800 p-0.5">
                                            {SORTS.map(({ key, label, icon: Icon }) => (
                                                <button key={key} type="button" role="radio" aria-checked={sort === key} onClick={() => setSort(key)}
                                                    className={`select-none inline-flex items-center gap-1 rounded px-2.5 py-1 text-sm ${sort === key ? 'bg-gray-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                                                    <Icon sx={{ fontSize: 16 }} /> {label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {
                                        visible.length === 0 ?
                                            <p className="rounded-lg border border-dashed border-gray-600 p-8 text-center text-gray-400">No author matches &ldquo;{query}&rdquo;.</p>
                                            :
                                            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                                                {visible.map(a => <AuthorCard key={a.name} author={a} />)}
                                            </div>
                                    }
                                    <div className="mt-12 flex justify-center">
                                        <Link href="/posts/tags" className="inline-flex items-center gap-1 rounded-full border border-gray-700 px-4 py-2 text-sm !text-gray-300 !no-underline hover:border-green-600 hover:!text-white">
                                            Explore all topics <ArrowForward sx={{ fontSize: 16 }} />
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

export default AuthorsPage;

export const getStaticProps = async () => {
    const articles = await fetchAllArticles()
    const stats = buildAuthorStats(articles)
    const profiles = await Promise.all(stats.map(s => fetchAuthorProfile(s.name)))
    return {
        props: {
            authors: stats.map((s, i) => ({ ...s, profile: profiles[i] })),
            totalArticles: articles.length,
        },
        revalidate: 300,
    }
}
