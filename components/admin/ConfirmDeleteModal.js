import { DeleteForever, WarningAmber } from "@mui/icons-material";
import { useEffect } from "react";

/**
 * Confirmation dialog shown before an article is permanently deleted.
 */
function ConfirmDeleteModal({ article, deleting = false, onCancel, onConfirm }) {
    useEffect(() => {
        if (!article) return
        const onKey = (e) => { if (e.key === 'Escape' && !deleting) onCancel() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [article, deleting])

    if (!article) return <></>

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm"
            onClick={() => { if (!deleting) onCancel() }}>
            <div role="dialog" aria-modal="true" aria-labelledby="delete-article-title"
                className="w-full max-w-md rounded-lg border border-gray-700 bg-gray-800 shadow-2xl p-6"
                onClick={e => e.stopPropagation()}>
                <div className="flex items-start gap-3">
                    <span className="shrink-0 rounded-full bg-red-500/20 p-2 text-red-500">
                        <WarningAmber />
                    </span>
                    <div className="min-w-0">
                        <h2 id="delete-article-title" className="text-lg font-bold text-white">Delete this article?</h2>
                        <p className="mt-1 text-sm text-gray-400">
                            <span className="font-semibold text-gray-200 break-words">&ldquo;{article.title}&rdquo;</span> will be permanently removed. This can&apos;t be undone.
                        </p>
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-2">
                    <button type="button" disabled={deleting} onClick={onCancel}
                        className="select-none rounded-md px-4 py-2 text-sm font-medium text-gray-200 bg-gray-700 hover:bg-gray-600 disabled:opacity-50">
                        Cancel
                    </button>
                    <button type="button" disabled={deleting} onClick={onConfirm} autoFocus
                        className="select-none inline-flex items-center gap-1 rounded-md px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-500 disabled:opacity-60 disabled:cursor-wait">
                        <DeleteForever fontSize="small" />
                        {deleting ? 'Deleting...' : 'Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmDeleteModal;
