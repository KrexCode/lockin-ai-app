package com.lockin.security;

import com.lockin.config.AppProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

@Component
@RequiredArgsConstructor
public class CookieHelper {

    private final AppProperties appProperties;

    public ResponseCookie buildSessionCookie(HttpServletRequest request, String token, Instant expiresAt) {
        long maxAgeSeconds = Math.max(1L, Duration.between(Instant.now(), expiresAt).getSeconds());
        String sameSite = resolveSameSite();
        boolean secure = isSecureRequest(request) || "None".equalsIgnoreCase(sameSite);
        return ResponseCookie.from(appProperties.getSession().getCookieName(), token)
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path("/")
                .maxAge(maxAgeSeconds)
                .build();
    }

    public ResponseCookie clearSessionCookie(HttpServletRequest request) {
        String sameSite = resolveSameSite();
        boolean secure = isSecureRequest(request) || "None".equalsIgnoreCase(sameSite);
        return ResponseCookie.from(appProperties.getSession().getCookieName(), "")
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path("/")
                .maxAge(0)
                .build();
    }

    public String extractSessionToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        String cookieName = appProperties.getSession().getCookieName();
        for (Cookie cookie : cookies) {
            if (cookieName.equals(cookie.getName())) {
                String value = cookie.getValue();
                if (value != null && !value.isBlank()) {
                    return value.trim();
                }
            }
        }
        return null;
    }

    private boolean isSecureRequest(HttpServletRequest request) {
        if (appProperties.getSession().isCookieSecure()) {
            return true;
        }
        if (request.isSecure()) {
            return true;
        }
        String proto = request.getHeader("X-Forwarded-Proto");
        return proto != null && proto.toLowerCase().contains("https");
    }

    private String resolveSameSite() {
        String configured = appProperties.getSession().getCookieSameSite();
        if (configured == null || configured.isBlank()) {
            return "Lax";
        }
        String normalized = configured.trim();
        if ("None".equalsIgnoreCase(normalized)) {
            return "None";
        }
        if ("Strict".equalsIgnoreCase(normalized)) {
            return "Strict";
        }
        return "Lax";
    }
}
