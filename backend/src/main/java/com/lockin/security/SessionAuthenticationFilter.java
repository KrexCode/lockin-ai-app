package com.lockin.security;

import com.lockin.service.SessionService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class SessionAuthenticationFilter extends OncePerRequestFilter {

    public static final String EXPIRED_SESSION_ATTR = "LOCKIN_SESSION_EXPIRED";

    private final CookieHelper cookieHelper;
    private final SessionService sessionService;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return "/".equals(path)
                || "/api/health".equals(path)
                || "/api/auth/login".equals(path)
                || path.startsWith("/api/auth/register/")
                || path.startsWith("/api/auth/forgot/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String token = cookieHelper.extractSessionToken(request);
        if (token != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            SessionService.SessionLookupResult lookup = sessionService.authenticateToken(token);
            if (lookup.user() != null) {
                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                        lookup.user(),
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_USER"))
                );
                auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(auth);
            } else if (lookup.expiredOrInvalid()) {
                request.setAttribute(EXPIRED_SESSION_ATTR, Boolean.TRUE);
                response.addHeader(HttpHeaders.SET_COOKIE, cookieHelper.clearSessionCookie(request).toString());
            }
        }

        filterChain.doFilter(request, response);
    }
}
