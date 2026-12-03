import { useGeekContext } from "@/context/ShareModalContext";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import toast from "react-hot-toast";
import TimeAgo from 'javascript-time-ago'
import { useEffect, useMemo, useState } from "react";
import { Add, ArrowBack, Delete, Edit, Refresh, Search, Visibility } from "@mui/icons-material";
import useAdminSession from "@/util/useAdminSession";
import AdminFooter from "@/components/admin/AdminFooter";
import ConfirmDeleteModal from "@/components/admin/ConfirmDeleteModal";

const timeAgo = new TimeAgo('en-US')
const FALLBACK_THUMBNAIL = "https://demo.plugins360.com/wp-content/uploads/2017/12/demo.png"

function ArticleRow({ article, canModify, onDelete }) {
    const [thumb, setThumb] = useState(article.thumbnail || FALLBACK_THUMBNAIL)
    const description = article.description || ""
    return (
        <li className="flex flex-col sm:flex-row gap-4 p-4 rounded-lg border border-gray-700 bg-gray-800 hover:border-gray-600 transition-colors">
            <Link href={`/posts/${article._id}`} className="shrink-0">
                <Image className="select-none w-full sm:w-40 h-32 sm:h-24 rounded-md object-cover bg-gray-700" width={320} height={192} quality={60}
                    src={thumb} alt="" onError={() => setThumb(FALLBACK_THUMBNAIL)} />
            </Link>
            <div className="min-w-0 flex-1 text-left">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-400">
                    <span className="font-medium text-gray-200">{article.author}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span title={new Date(article.created).toLocaleString('en-US', { hour12: true })}>
                        {article.created ? timeAgo.format(new Date(article.created)) : ''}
                    </span>
                    <span aria-hidden="true">&middot;</span>
                    <span>#{article._id}</span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-white break-words">
                    <Link className="article-title" href={`/posts/${article._id}`}>{article.title}</Link>
                </h2>
                <p className="mt-1 text-sm font-light text-gray-400 break-words">
                    {`${description.substring(0, 140)}${description.length > 140 ? '...' : ''}`}
                </p>
                {
                    article.tags && article.tags.length > 0 &&
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        {article.tags.map(tag => (
                            <span key={tag} className="text-xs text-green-600 px-2 py-0.5 rounded-2xl bg-gray-700">{tag}</span>
                        ))}
                    </div>
                }
            </div>
            <div className="flex sm:flex-col gap-2 sm:justify-center shrink-0">
                <Link href={`/posts/${article._id}`} title="View article"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium bg-gray-700 hover:bg-gray-600 !text-gray-200 !no-underline">
                    <Visibility fontSize="small" /> View
                </Link>
                {
                    canModify ?
                        <>
                            <Link href={`/admin/articles/${article._id}/edit`} title="Edit article"
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium bg-green-600 hover:bg-green-400 !text-white hover:!text-black !no-underline">
                                <Edit fontSize="small" /> Edit
                            </Link>
                            <button type="button" onClick={() => onDelete(article)} title="Delete article"
                                className="flex-1 sm:flex-none select-none inline-flex items-center justify-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium bg-red-600 hover:bg-red-500 text-white">
                                <Delete fontSize="small" /> Delete
                            </button>
                        </>
                        : <></>
                }
            </div>
        </li>
    )
}

function AdminArticles() {
    const [hostUrl, sethostUrl] = useState("https://csgeeksblog.netlify.app")
    const [hostName, sethostName] = useState("csgeeksblog.netlify.app")
    const { sidebarMinimize } = useGeekContext()
    const session = useAdminSession()
    const [articles, setArticles] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [query, setQuery] = useState("")
    const [showOnlyMine, setShowOnlyMine] = useState(false)
    const [pendingDelete, setPendingDelete] = useState(null)
    const [deleting, setDeleting] = useState(false)

    useEffect(() => {
        if (window.location.origin !== hostUrl)
            sethostUrl(window.location.origin)
        if (window.location.host !== hostName)
            sethostName(window.location.host)
    }, [])

    const fetchArticles = () => {
        setLoading(true)
        setLoadError(false)
        // Fetched without the token on purpose: the public listing returns every
        // article; ownership is applied below the same way the backend applies it.
        axios.get(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog/posts?orderby=created&order=desc`, { timeout: 60000 })
            .then(response => {
                if (response.data.success && Array.isArray(response.data.articles))
                    setArticles(response.data.articles)
                else if (response.data['Server Error'] && /No Posts/i.test(response.data['Server Error']))
                    setArticles([])
                else
                    setLoadError(response.data['Server Error'] || response.data.response || 'Failed to load articles')
            })
            .catch(err => setLoadError(err.message))
            .finally(() => setLoading(false))
    }

    useEffect(() => {
        if (session.status === 'ok') {
            setShowOnlyMine(!session.isAdmin)
            fetchArticles()
        }
    }, [session.status])

    // Superusers may modify every article; regular authors only their own.
    const canModify = (article) => session.isAdmin || article.author === session.author

    const visibleArticles = useMemo(() => {
        const q = query.trim().toLowerCase()
        return articles.filter(a => {
            if (showOnlyMine && a.author !== session.author) return false
            if (!q) return true
            return [a.title, a.description, a.author, ...(a.tags || [])]
                .some(v => v && String(v).toLowerCase().includes(q))
        })
    }, [articles, query, showOnlyMine, session.author])

    const confirmDelete = () => {
        const article = pendingDelete
        const id = Number(article && article._id)
        // The delete endpoint wipes EVERY article when `id` is missing,
        // so never send the request without a valid numeric id.
        if (!Number.isInteger(id) || id <= 0) {
            toast.error('Invalid article id')
            setPendingDelete(null)
            return
        }
        setDeleting(true)
        axios.get(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog/post/delete?id=${id}&token=${encodeURIComponent(session.token)}`, { timeout: 60000 })
            .then(response => {
                const msg = response.data.response || response.data.result || ''
                if (response.data.success !== false && /have been deleted/i.test(msg)) {
                    setArticles(list => list.filter(a => a._id !== article._id))
                    toast.success('Article deleted')
                    setPendingDelete(null)
                } else {
                    toast.error(msg || 'Failed to delete article')
                }
            })
            .catch(err => toast.error(err.message))
            .finally(() => setDeleting(false))
    }

    const myCount = articles.filter(a => a.author === session.author).length

    return (
        <>
            <Head>
                <title>Manage Articles | CSGeeks Blog</title>
                <meta name="description" content="Manage articles of Official CS Geeks Blog; know the tech, feel the tech! A place for tech." />
                <meta name="robots" content="noindex" />
                <meta property="og:type" content="article" />
                <meta name="author" content="CSGeeks" />
                <meta property="og:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
                <meta property="og:image:secure" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
                <meta property="og:image:width" content="526" />
                <meta property="og:image:height" content="275" />
                <meta property="og:image:type" content="image/jpeg" />
                <meta property="og:title" content="Manage Articles | CSGeeks Blog" />
                <meta property="og:description" content="Manage articles of CSGeeks Blog" />
                <meta property="og:url" content={`${hostUrl}/admin/articles`} />
                <meta property="og:site_name" content={`${hostName}`} />

                <meta name="twitter:card" content="summary_large_image" />
                <meta property="twitter:domain" content={`${hostName}`} />
                <meta property="twitter:url" content={`${hostUrl}/admin/articles`} />
                <meta name="twitter:title" content="Manage articles | CSGeeks Blog" />
                <meta name="twitter:description" content="Manage articles of CSGeeks Blog" />
                <meta name="twitter:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
            </Head>

            <div className={`main-container ${sidebarMinimize ? 'main-container-minimized' : ''}`}>
                <div className={`posts-sections ${sidebarMinimize ? 'sidebar-minimized-posts-sections' : ''}`}>
                    <main className="min-h-[85vh] pt-8 pb-16 lg:pt-12 bg-gray-900">
                        <div className="mx-auto w-full max-w-4xl px-4">
                            <Link href="/admin" className="inline-flex items-center gap-1 text-sm !text-gray-400 hover:!text-white !no-underline">
                                <ArrowBack fontSize="small" /> Admin Panel
                            </Link>
                            <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
                                <div className="text-left">
                                    <h1 className="text-3xl font-extrabold text-white">Manage Articles</h1>
                                    <p className="mt-1 text-sm text-gray-400">
                                        {session.status !== 'ok' ? 'Checking your session...' :
                                            <>Signed in as <span className="text-green-600 font-medium">{session.author}</span>{session.isAdmin ? ' (superuser)' : ''} &middot; {articles.length} total &middot; {myCount} yours</>}
                                    </p>
                                </div>
                                <Link href="/admin/articles/create"
                                    className="inline-flex items-center gap-1 rounded-md px-4 py-2 text-sm font-medium bg-[rgb(46,178,103)] hover:bg-[rgb(106,185,140)] !text-white !no-underline">
                                    <Add fontSize="small" /> New Article
                                </Link>
                            </header>

                            <div className="mt-6 flex flex-wrap items-center gap-3">
                                <label className="relative flex-1 min-w-[200px]">
                                    <span className="sr-only">Search articles</span>
                                    <Search fontSize="small" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input type="search" value={query} onChange={e => setQuery(e.target.value)}
                                        placeholder="Search by title, tag, author..."
                                        className="w-full rounded-md bg-gray-700 border border-gray-600 pl-9 pr-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-green-600" />
                                </label>
                                {
                                    session.isAdmin &&
                                    <label className="select-none inline-flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                                        <input type="checkbox" checked={showOnlyMine} onChange={e => setShowOnlyMine(e.target.checked)} className="accent-green-600" />
                                        Only mine
                                    </label>
                                }
                                <button type="button" onClick={fetchArticles} disabled={loading || session.status !== 'ok'} title="Reload"
                                    className="select-none inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm bg-gray-700 hover:bg-gray-600 text-gray-200 disabled:opacity-50">
                                    <Refresh fontSize="small" className={loading ? 'animate-spin' : ''} /> Reload
                                </button>
                            </div>

                            <section className="mt-6">
                                {
                                    session.status !== 'ok' || loading ?
                                        <ul className="space-y-3" aria-busy="true">
                                            {[0, 1, 2].map(i => (
                                                <li key={i} className="h-28 rounded-lg border border-gray-700 bg-gray-800 animate-pulse" />
                                            ))}
                                        </ul>
                                        : loadError ?
                                            <div className="rounded-lg border border-red-600/50 bg-gray-800 p-6 text-center">
                                                <p className="text-red-500 font-medium">Couldn&apos;t load articles</p>
                                                <p className="mt-1 text-sm text-gray-400">{String(loadError)}</p>
                                                <button type="button" onClick={fetchArticles} className="mt-4 rounded-md px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 text-gray-200">Try again</button>
                                            </div>
                                            : visibleArticles.length === 0 ?
                                                <div className="rounded-lg border border-dashed border-gray-600 p-10 text-center">
                                                    <p className="text-gray-200 font-medium">{articles.length === 0 || !query ? 'No articles yet' : 'No articles match your search'}</p>
                                                    <p className="mt-1 text-sm text-gray-400">
                                                        {query ? 'Try a different keyword.' : 'Publish your first article to see it here.'}
                                                    </p>
                                                </div>
                                                :
                                                <ul className="space-y-3">
                                                    {visibleArticles.map(article => (
                                                        <ArticleRow key={article._id} article={article} canModify={canModify(article)} onDelete={setPendingDelete} />
                                                    ))}
                                                </ul>
                                }
                            </section>
                        </div>
                    </main>
                    <AdminFooter />
                </div>
            </div>
            <ConfirmDeleteModal article={pendingDelete} deleting={deleting}
                onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} />
        </>
    );
}

export default AdminArticles;
