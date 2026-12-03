import axios from "axios";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { useGeekContext } from "@/context/ShareModalContext";
import { getCookie } from "@/util/TokenUtil";

/**
 * Guards admin-only pages.
 * Verifies the stored token with `/blog/login/check` and redirects to the
 * login page when it is missing or invalid.
 *
 * Returns { status: 'loading' | 'ok', author, isAdmin, token }
 *  - isAdmin === true  -> superuser (can manage every article)
 *  - isAdmin === false -> regular author (backend only lets them edit their own)
 */
export default function useAdminSession() {
    const router = useRouter()
    const { setAdminLoggedIn, setCreateArticleAuthor } = useGeekContext()
    const [session, setSession] = useState({ status: 'loading', author: "", isAdmin: false, token: "" })

    useEffect(() => {
        const token = getCookie('token')
        if (!token) {
            router.replace('/admin/login')
            return
        }
        let cancelled = false
        axios.get(`${process.env.NEXT_PUBLIC_CSGEEKS_API}/blog/login/check?token=${encodeURIComponent(token)}`, { timeout: 60000 })
            .then(response => {
                if (cancelled) return
                if (response.data.success) {
                    setAdminLoggedIn(true)
                    setCreateArticleAuthor(response.data.author)
                    setSession({ status: 'ok', author: response.data.author, isAdmin: !!response.data.admin, token })
                } else {
                    setAdminLoggedIn(false)
                    setCreateArticleAuthor("")
                    router.replace('/admin/login')
                }
            })
            .catch(() => {
                if (cancelled) return
                setAdminLoggedIn(false)
                router.replace('/admin/login')
            })
        return () => { cancelled = true }
    }, [])

    return session
}
