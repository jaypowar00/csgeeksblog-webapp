import { useGeekContext } from "@/context/ShareModalContext";
import Head from "next/head";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import toast from "react-hot-toast";
import validator from "validator";
import { useRouter } from "next/router";
import { useEffect, useMemo, useRef, useState } from "react";
import ArticleMarkdown from "@/components/ArticleMarkdown";
import { MarkdownHelp, MarkdownToolbar, useMarkdownEditor } from "@/components/admin/MarkdownToolbar";
import { TextareaAutosize } from "@mui/base";
import { ArrowBack, Close, Delete, Save } from "@mui/icons-material";
import useAdminSession from "@/util/useAdminSession";
import AdminFooter from "@/components/admin/AdminFooter";
import ConfirmDeleteModal from "@/components/admin/ConfirmDeleteModal";

const FALLBACK_THUMBNAIL = "https://demo.plugins360.com/wp-content/uploads/2017/12/demo.png"
const DESCRIPTION_LIMIT = 300

const toForm = (article) => ({
    title: article.title || "",
    description: article.description || "",
    content: article.content || "",
    thumbnail: article.thumbnail && article.thumbnail !== FALLBACK_THUMBNAIL ? article.thumbnail : "",
    tags: Array.isArray(article.tags) ? article.tags.filter(Boolean) : [],
})

function EditAdminArticle() {
    const router = useRouter()
    const { articleId } = router.query
    const [hostUrl, sethostUrl] = useState("https://csgeeksblog.netlify.app")
    const [hostName, sethostName] = useState("csgeeksblog.netlify.app")
    const { sidebarMinimize } = useGeekContext()
    const session = useAdminSession()

    const [article, setArticle] = useState(null)
    const [form, setForm] = useState(null)
    const [loadError, setLoadError] = useState(false)
    const [tab, setTab] = useState('write')
    const [tagInput, setTagInput] = useState("")
    const [knownTags, setKnownTags] = useState([])
    const [thumbBroken, setThumbBroken] = useState(false)
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState(false)
    const [confirmingDelete, setConfirmingDelete] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const contentRef = useRef(null)
    const { apply: applyFormat, onKeyDown: onContentKeyDown } = useMarkdownEditor(
        contentRef, form ? form.content : "", value => update('content', value))

    useEffect(() => {
        if (window.location.origin !== hostUrl)
            sethostUrl(window.location.origin)
        if (window.location.host !== hostName)
            sethostName(window.location.host)
        axios.get(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog?get=tags`, { timeout: 60000 })
            .then(response => { if (Array.isArray(response.data.tags)) setKnownTags(response.data.tags) })
            .catch(() => { })
    }, [])

    useEffect(() => {
        if (session.status !== 'ok' || !router.isReady) return
        const id = Number(articleId)
        if (!Number.isInteger(id) || id <= 0) {
            setLoadError('Invalid article id')
            return
        }
        axios.get(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog/post?id=${id}`, { timeout: 60000 })
            .then(response => {
                if (response.data.success && response.data.article) {
                    setArticle(response.data.article)
                    setForm(toForm(response.data.article))
                } else {
                    setLoadError(response.data['Server Error'] || 'Article not found')
                }
            })
            .catch(err => setLoadError(err.message))
    }, [session.status, router.isReady, articleId])

    const canModify = !!article && (session.isAdmin || article.author === session.author)

    const isDirty = useMemo(() => {
        if (!article || !form) return false
        return JSON.stringify(form) !== JSON.stringify(toForm(article))
    }, [article, form])

    // Warn before leaving the page with unsaved changes.
    useEffect(() => {
        if (!isDirty) return
        const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = '' }
        const onRouteChange = (url) => {
            if (saving || deleting) return
            if (!window.confirm('You have unsaved changes. Leave this page?')) {
                router.events.emit('routeChangeError')
                throw 'Route change aborted (unsaved changes).'
            }
        }
        window.addEventListener('beforeunload', onBeforeUnload)
        router.events.on('routeChangeStart', onRouteChange)
        return () => {
            window.removeEventListener('beforeunload', onBeforeUnload)
            router.events.off('routeChangeStart', onRouteChange)
        }
    }, [isDirty, saving, deleting])

    const update = (field, value) => {
        setSaveError(false)
        setForm(f => ({ ...f, [field]: value }))
    }

    const addTag = () => {
        const tag = tagInput.trim().replace(/,/g, '')
        if (tag && !form.tags.includes(tag))
            update('tags', [...form.tags, tag])
        setTagInput("")
    }

    const removeTag = (tag) => update('tags', form.tags.filter(t => t !== tag))

    const validate = () => {
        if (!form.title.trim()) return 'Title is required.'
        if (!form.content.trim()) return 'Content is required.'
        if (form.tags.length === 0) return 'Add at least 1 tag.'
        if (form.thumbnail && !validator.isURL(form.thumbnail)) return 'Thumbnail must be a valid URL.'
        return false
    }

    const save = () => {
        const problem = validate()
        if (problem) { setSaveError(problem); return }
        setSaving(true)
        setSaveError(false)
        const payload = {
            title: form.title.trim(),
            content: form.content,
            description: form.description.trim(),
            thumbnail: form.thumbnail.trim(),
            // backend only accepts tags as a comma separated string on update
            tags: form.tags.join(","),
        }
        axios.put(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog/update?id=${article._id}&token=${encodeURIComponent(session.token)}`, payload, { timeout: 60000 })
            .then(response => {
                if (response.data.success) {
                    const saved = { ...article, ...payload, tags: form.tags }
                    setArticle(saved)
                    setForm(toForm(saved))
                    toast.success('Article updated')
                } else {
                    setSaveError(response.data.result || response.data.response || response.data['Server Error'] || 'Failed to update article')
                }
            })
            .catch(err => setSaveError(err.response?.data?.result || err.message))
            .finally(() => setSaving(false))
    }

    const confirmDelete = () => {
        const id = Number(article && article._id)
        // never call delete without a valid id: the endpoint deletes ALL articles otherwise
        if (!Number.isInteger(id) || id <= 0) return
        setDeleting(true)
        axios.get(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog/post/delete?id=${id}&token=${encodeURIComponent(session.token)}`, { timeout: 60000 })
            .then(response => {
                const msg = response.data.response || response.data.result || ''
                if (response.data.success !== false && /have been deleted/i.test(msg)) {
                    toast.success('Article deleted')
                    setArticle(null)
                    setForm(null)
                    router.replace('/admin/articles')
                } else {
                    toast.error(msg || 'Failed to delete article')
                    setDeleting(false)
                }
            })
            .catch(err => { toast.error(err.message); setDeleting(false) })
    }

    const inputClass = "w-full rounded-md bg-gray-700 border border-gray-600 px-3 py-2 text-white placeholder-gray-400 focus:outline-none focus:border-green-600 disabled:opacity-60"
    const labelClass = "block mb-1.5 text-sm font-medium text-gray-200"

    return (
        <>
            <Head>
                <title>{`Edit ${article ? `"${article.title}"` : 'Article'} | CSGeeks Blog`}</title>
                <meta name="description" content="Edit article of Official CS Geeks Blog" />
                <meta name="robots" content="noindex" />
                <meta property="og:title" content="Edit Article | CSGeeks Blog" />
                <meta property="og:site_name" content={`${hostName}`} />
                <meta property="og:image" content={`${hostUrl}/CSGeeksBlog-OG-Thumbnail.jpg`} />
            </Head>

            <div className={`main-container ${sidebarMinimize ? 'main-container-minimized' : ''}`}>
                <div className={`posts-sections ${sidebarMinimize ? 'sidebar-minimized-posts-sections' : ''}`}>
                    <main className="min-h-[85vh] pt-8 pb-16 lg:pt-12 bg-gray-900">
                        <div className="mx-auto w-full max-w-3xl px-4 text-left">
                            <Link href="/admin/articles" className="inline-flex items-center gap-1 text-sm !text-gray-400 hover:!text-white !no-underline">
                                <ArrowBack fontSize="small" /> All articles
                            </Link>

                            {
                                loadError ?
                                    <div className="mt-6 rounded-lg border border-red-600/50 bg-gray-800 p-6 text-center">
                                        <p className="text-red-500 font-medium">Couldn&apos;t open this article</p>
                                        <p className="mt-1 text-sm text-gray-400">{String(loadError)}</p>
                                        <Link href="/admin/articles" className="inline-block mt-4 rounded-md px-4 py-2 text-sm bg-gray-700 hover:bg-gray-600 !text-gray-200 !no-underline">Back to articles</Link>
                                    </div>
                                    : !form ?
                                        <div className="mt-6 space-y-4 animate-pulse" aria-busy="true">
                                            <div className="h-9 w-2/3 rounded bg-gray-800" />
                                            <div className="h-48 rounded-lg bg-gray-800" />
                                            <div className="h-72 rounded-lg bg-gray-800" />
                                        </div>
                                        :
                                        <form className="mt-3" onSubmit={e => { e.preventDefault(); save() }}>
                                            <header className="flex flex-wrap items-center justify-between gap-3">
                                                <div>
                                                    <h1 className="text-3xl font-extrabold text-white">Edit Article</h1>
                                                    <p className="mt-1 text-sm text-gray-400">
                                                        #{article._id} by <span className="text-gray-200">{article.author}</span>
                                                        {article.created ? <> &middot; published {new Date(article.created).toLocaleDateString('en-US', { dateStyle: 'medium' })}</> : ''}
                                                        {' '}&middot; <Link href={`/posts/${article._id}`} target="_blank" className="!text-green-600">view live</Link>
                                                    </p>
                                                </div>
                                                {isDirty && <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/20 text-yellow-400">Unsaved changes</span>}
                                            </header>

                                            {
                                                !canModify &&
                                                <div className="mt-4 rounded-md border border-yellow-500/40 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-300">
                                                    This article belongs to <b>{article.author}</b>. Only its author or a superuser can modify it.
                                                </div>
                                            }

                                            <fieldset disabled={!canModify || saving || deleting} className="mt-6 space-y-6">
                                                <div>
                                                    <label htmlFor="title" className={labelClass}>Title</label>
                                                    <input id="title" value={form.title} onChange={e => update('title', e.target.value)}
                                                        className={`${inputClass} text-xl font-bold`} placeholder="Article title" />
                                                </div>

                                                <div>
                                                    <label htmlFor="thumbnail" className={labelClass}>Thumbnail URL <span className="text-gray-400 font-normal">(optional)</span></label>
                                                    <input id="thumbnail" type="url" value={form.thumbnail} onChange={e => { setThumbBroken(false); update('thumbnail', e.target.value) }}
                                                        className={inputClass} placeholder="https://..." />
                                                    <div className="mt-2 overflow-hidden rounded-lg border border-gray-700 bg-gray-800">
                                                        <Image className="w-full h-48 sm:h-64 object-cover select-none" width={1080} height={0} quality={60} alt="Thumbnail preview"
                                                            src={form.thumbnail && !thumbBroken && validator.isURL(form.thumbnail) ? form.thumbnail : FALLBACK_THUMBNAIL}
                                                            onError={() => setThumbBroken(true)} />
                                                    </div>
                                                    {thumbBroken && <p className="mt-1 text-xs text-yellow-400">That image couldn&apos;t be loaded, showing the default thumbnail.</p>}
                                                </div>

                                                <div>
                                                    <label htmlFor="description" className={labelClass}>
                                                        Description <span className="text-gray-400 font-normal">({form.description.length}/{DESCRIPTION_LIMIT}; leave empty to use the start of the content)</span>
                                                    </label>
                                                    <TextareaAutosize id="description" minRows={3} maxLength={DESCRIPTION_LIMIT} value={form.description}
                                                        onChange={e => update('description', e.target.value)} className={`${inputClass} resize-none`} />
                                                </div>

                                                <div>
                                                    <span className={labelClass}>Tags</span>
                                                    <div className="flex flex-wrap gap-1.5 mb-2">
                                                        {form.tags.length === 0 && <span className="text-sm text-gray-400">No tags yet.</span>}
                                                        {form.tags.map(tag => (
                                                            <span key={tag} className="inline-flex items-center gap-1 text-sm text-green-600 pl-2.5 pr-1 py-0.5 rounded-2xl bg-gray-700">
                                                                {tag}
                                                                <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`}
                                                                    className="rounded-full p-0.5 text-gray-400 hover:text-white hover:bg-gray-600">
                                                                    <Close sx={{ fontSize: 14 }} />
                                                                </button>
                                                            </span>
                                                        ))}
                                                    </div>
                                                    <div className="flex gap-2">
                                                        <input value={tagInput} onChange={e => setTagInput(e.target.value)} list="known-tags"
                                                            onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag() } }}
                                                            className={inputClass} placeholder="Add a tag and press Enter" />
                                                        <datalist id="known-tags">
                                                            {knownTags.filter(t => !form.tags.includes(t)).map(t => <option key={t} value={t} />)}
                                                        </datalist>
                                                        <button type="button" onClick={addTag} className="select-none shrink-0 rounded-md px-4 py-2 text-sm font-medium bg-gray-700 hover:bg-gray-600 text-gray-200">Add</button>
                                                    </div>
                                                </div>

                                                <div>
                                                    <div className="flex items-end justify-between">
                                                        <span className={labelClass}>Content <span className="text-gray-400 font-normal">(Markdown)</span></span>
                                                        <div role="tablist" className="mb-1.5 inline-flex rounded-md bg-gray-800 p-0.5 text-sm">
                                                            {['write', 'preview'].map(t => (
                                                                <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                                                                    className={`select-none capitalize rounded px-3 py-1 ${tab === t ? 'bg-gray-600 text-white' : 'text-gray-400 hover:text-white'}`}>
                                                                    {t}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    {
                                                        tab === 'write' ?
                                                            <>
                                                                <MarkdownToolbar apply={applyFormat} disabled={!canModify} />
                                                                <TextareaAutosize ref={contentRef} minRows={18} value={form.content} onChange={e => update('content', e.target.value)} onKeyDown={onContentKeyDown}
                                                                    placeholder="Write your article in markdown... (Ctrl+B / Ctrl+I / Ctrl+K)" className={`${inputClass} !rounded-t-none font-mono text-sm leading-relaxed`} />
                                                                <MarkdownHelp />
                                                            </>
                                                            :
                                                            <div className="min-h-[300px] rounded-md border border-gray-600 bg-gray-800 p-4">
                                                                <ArticleMarkdown>
                                                                    {/\S/.test(form.content) ? form.content : "*Nothing to preview yet.*"}
                                                                </ArticleMarkdown>
                                                            </div>
                                                    }
                                                </div>
                                            </fieldset>

                                            {saveError && <p role="alert" className="mt-4 text-sm text-red-500">{saveError}</p>}

                                            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-700 pt-6">
                                                <button type="button" disabled={!canModify || saving || deleting} onClick={() => setConfirmingDelete(true)}
                                                    className="select-none inline-flex items-center gap-1 rounded-md px-4 py-2 text-sm font-medium text-red-500 border border-red-600/50 hover:bg-red-600 hover:text-white disabled:opacity-40 disabled:pointer-events-none">
                                                    <Delete fontSize="small" /> Delete article
                                                </button>
                                                <div className="flex gap-2">
                                                    <button type="button" disabled={!isDirty || saving} onClick={() => { setForm(toForm(article)); setSaveError(false); setThumbBroken(false) }}
                                                        className="select-none rounded-md px-4 py-2 text-sm font-medium bg-gray-700 hover:bg-gray-600 text-gray-200 disabled:opacity-40">
                                                        Discard changes
                                                    </button>
                                                    <button type="submit" disabled={!canModify || !isDirty || saving}
                                                        className="select-none inline-flex items-center gap-1 rounded-md px-5 py-2 text-sm font-medium bg-green-600 hover:bg-green-400 text-white hover:text-black disabled:opacity-40 disabled:pointer-events-none">
                                                        <Save fontSize="small" /> {saving ? 'Saving...' : 'Save changes'}
                                                    </button>
                                                </div>
                                            </div>
                                        </form>
                            }
                        </div>
                    </main>
                    <AdminFooter />
                </div>
            </div>
            <ConfirmDeleteModal article={confirmingDelete ? article : null} deleting={deleting}
                onCancel={() => setConfirmingDelete(false)} onConfirm={confirmDelete} />
        </>
    );
}

export default EditAdminArticle;
