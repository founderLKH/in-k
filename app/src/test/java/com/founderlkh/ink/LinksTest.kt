package com.founderlkh.ink

import com.founderlkh.ink.Links.Where
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LinksTest {
    private fun check(want: Where, vararg urls: String) = urls.forEach { assertEquals(it, want, Links.where(it)) }

    @Test fun ourPagesStayInside() = check(Where.INSIDE, "https://founderlkh.github.io/in-k/", "https://founderlkh.github.io/in-k/ko/", "https://founderlkh.github.io/in-k/app/#map-Busan", "https://FounderLKH.github.io/in-k/app/?x=1#find/a b", "https://founderlkh.github.io/in-k")
    @Test fun othersGoOutside() = check(Where.OUTSIDE, "https://www.hikorea.go.kr/", "http://founderlkh.github.io/in-k/", "https://founderlkh.github.io/other/", "https://founderlkh.github.io/in-kk/", "https://founderlkh.github.io.evil.example/in-k/", "https://evil.example/?u=https://founderlkh.github.io/in-k/", "tel:119", "mailto:a@b.c", "sms:1345", "tmap://search?name=x", "intent://search?name=x#Intent;scheme=tmap;package=com.skt.tmap.ku;end")
    @Test fun googleSignInIsNotOpenedInside() = check(Where.SIGN_IN, "https://accounts.google.com/o/oauth2/auth?x=1", "https://some-project.firebaseapp.com/__/auth/handler?x=1")
    @Test fun dangerousSchemesAreBlocked() = check(Where.BLOCKED, "javascript:alert(1)", "file:///data/data/x", "content://x/y", "data:text/html,hi", "", "nonsense")

    @Test fun pullToRefreshOnlyWhereThePageItselfScrolls() {
        assertTrue(Links.canPullToRefresh("https://founderlkh.github.io/in-k/ko/")); assertFalse(Links.canPullToRefresh("https://founderlkh.github.io/in-k/app/#map")); assertFalse(Links.canPullToRefresh(null))
    }

    @Test fun oldWebViewsAreNoticed() {
        assertTrue(Links.tooOld("Mozilla/5.0 (Linux; Android 9; wv) Chrome/69.0.3497.100 Mobile Safari/537.36")); assertTrue(Links.tooOld("x Chrome/92.0.1 y"))
        assertFalse(Links.tooOld("x Chrome/93.0.1 y")); assertFalse(Links.tooOld("x Chrome/143.0.0.0 y")); assertFalse(Links.tooOld("no version")); assertFalse(Links.tooOld(null))
    }

    @Test fun sharedTextBecomesASearch() {
        val enc = { s: String -> s.replace(" ", "%20") }
        assertEquals("https://founderlkh.github.io/in-k/app/#find/trash%20day", Links.shared("trash  day https://example.com/a", enc))
        assertEquals("https://founderlkh.github.io/in-k/app/#map", Links.shared("look https://founderlkh.github.io/in-k/app/#map", enc))
        assertEquals("https://founderlkh.github.io/in-k/app/", Links.shared("https://example.com/a", enc))
    }
}
