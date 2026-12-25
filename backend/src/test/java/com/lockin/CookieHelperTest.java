package com.lockin;

import com.lockin.config.AppProperties;
import com.lockin.security.CookieHelper;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseCookie;
import org.springframework.mock.web.MockHttpServletRequest;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;

class CookieHelperTest {

    @Test
    void localHttpUsesLaxAndNonSecureCookie() {
        AppProperties props = new AppProperties();
        props.getSession().setCookieSecure(false);
        props.getSession().setCookieSameSite("Lax");

        CookieHelper helper = new CookieHelper(props);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/login");

        ResponseCookie cookie = helper.buildSessionCookie(
                request,
                "token-123",
                Instant.now().plus(24, ChronoUnit.HOURS)
        );

        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.isSecure()).isFalse();
        assertThat(cookie.getSameSite()).isEqualTo("Lax");
    }

    @Test
    void renderCrossSiteNoneForcesSecureCookie() {
        AppProperties props = new AppProperties();
        props.getSession().setCookieSecure(false);
        props.getSession().setCookieSameSite("None");

        CookieHelper helper = new CookieHelper(props);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/login");

        ResponseCookie cookie = helper.buildSessionCookie(
                request,
                "token-prod",
                Instant.now().plus(24, ChronoUnit.HOURS)
        );

        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.isSecure()).isTrue();
        assertThat(cookie.getSameSite()).isEqualTo("None");
    }

    @Test
    void forwardedHttpsProtoEnablesSecureFlag() {
        AppProperties props = new AppProperties();
        props.getSession().setCookieSecure(false);
        props.getSession().setCookieSameSite("Lax");

        CookieHelper helper = new CookieHelper(props);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/login");
        request.addHeader("X-Forwarded-Proto", "https");

        ResponseCookie cookie = helper.buildSessionCookie(
                request,
                "token-fwd",
                Instant.now().plus(24, ChronoUnit.HOURS)
        );

        assertThat(cookie.isSecure()).isTrue();
        assertThat(cookie.getSameSite()).isEqualTo("Lax");
    }
}
