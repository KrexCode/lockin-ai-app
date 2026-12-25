package com.lockin.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.dto.ApiErrorResponse;
import com.lockin.security.SessionAuthenticationFilter;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.net.URI;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final SessionAuthenticationFilter sessionAuthenticationFilter;
    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public FilterRegistrationBean<SessionAuthenticationFilter> sessionFilterRegistration(
            SessionAuthenticationFilter filter
    ) {
        FilterRegistrationBean<SessionAuthenticationFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(eh -> eh.authenticationEntryPoint(jsonAuthenticationEntryPoint()))
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(
                                "/",
                                "/api/health",
                                "/api/auth/register/request-otp",
                                "/api/auth/register/verify-otp",
                                "/api/auth/login",
                                "/api/auth/logout",
                                "/api/auth/forgot/request-otp",
                                "/api/auth/forgot/reset-password"
                        ).permitAll()
                        .anyRequest().authenticated()
                )
                .addFilterBefore(sessionAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public AuthenticationEntryPoint jsonAuthenticationEntryPoint() {
        return (request, response, authException) -> {
            boolean wasExpired = Boolean.TRUE.equals(
                    request.getAttribute(SessionAuthenticationFilter.EXPIRED_SESSION_ATTR));
            String message = wasExpired
                    ? "Your 24-hour session has expired. Please sign in again."
                    : "Unauthorized. Please sign in.";
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            ApiErrorResponse err = new ApiErrorResponse(
                    HttpStatus.UNAUTHORIZED.value(),
                    message,
                    message,
                    Instant.now(),
                    null,
                    null
            );
            objectMapper.writeValue(response.getWriter(), err);
        };
    }

    private static final List<String> DEFAULT_ALLOWED_ORIGINS = List.of(
            "https://stay-lockin.vercel.app",
            "https://lockin-ai-app.onrender.com",
            "https://lockin-frontend.onrender.com",
            "http://192.168.1.112:5173",
            "http://192.168.1.112",
            "https://192.168.1.112:5173",
            "https://192.168.1.112",
            "http://localhost:5173",
            "http://127.0.0.1:5173"
    );

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        Set<String> originSet = new LinkedHashSet<>(DEFAULT_ALLOWED_ORIGINS);
        if (appProperties.getCors().getAllowedOrigins() != null) {
            for (String raw : appProperties.getCors().getAllowedOrigins()) {
                addNormalizedOrigin(originSet, raw);
            }
        }
        config.setAllowedOrigins(List.copyOf(originSet));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        config.setAllowedHeaders(List.of("Content-Type", "Authorization", "Accept", "Cache-Control", "X-Requested-With", "Origin"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    private static void addNormalizedOrigin(Set<String> target, String raw) {
        if (raw == null) return;
        String trimmed = raw.trim().replaceAll("/+$", "");
        if (trimmed.isBlank() || "*".equals(trimmed)) return;

        if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
            target.add("http://" + trimmed);
            target.add("https://" + trimmed);
            if (!trimmed.contains(":")) {
                target.add("http://" + trimmed + ":5173");
            }
            return;
        }

        try {
            URI uri = URI.create(trimmed);
            if (uri.getScheme() != null && uri.getHost() != null) {
                String origin = uri.getScheme().toLowerCase() + "://" + uri.getHost().toLowerCase()
                        + (uri.getPort() > 0 ? ":" + uri.getPort() : "");
                target.add(origin);
                return;
            }
        } catch (IllegalArgumentException ignored) {
            // Fall through to trimmed origin string if URI parsing fails
        }
        target.add(trimmed);
    }
}
