package com.lockin.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.security.SessionAuthenticationFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class SecurityCorsTest {

    @Test
    void includesRequiredProductionAndLanOriginsAndStripsPathsOrWildcards() {
        AppProperties props = new AppProperties();
        props.getCors().setAllowedOrigins(List.of(
                "*",
                "https://lockin-ai-app.onrender.com/api/auth/register/request-otp",
                "192.168.1.112",
                "https://custom-lockin.vercel.app/"
        ));

        SecurityConfig config = new SecurityConfig(
                mock(SessionAuthenticationFilter.class),
                props,
                new ObjectMapper()
        );

        CorsConfigurationSource source = config.corsConfigurationSource();
        CorsConfiguration cors = source.getCorsConfiguration(new MockHttpServletRequest("POST", "/api/auth/register/request-otp"));

        assertNotNull(cors);
        List<String> allowed = cors.getAllowedOrigins();
        assertNotNull(allowed);
        assertFalse(allowed.contains("*"));
        assertTrue(allowed.contains("https://stay-lockin.vercel.app"));
        assertTrue(allowed.contains("https://lockin-ai-app.onrender.com"));
        assertTrue(allowed.contains("http://192.168.1.112:5173"));
        assertTrue(allowed.contains("http://192.168.1.112"));
        assertTrue(allowed.contains("https://192.168.1.112"));
        assertTrue(allowed.contains("http://localhost:5173"));
        assertTrue(allowed.contains("https://custom-lockin.vercel.app"));
        assertEquals(Boolean.TRUE, cors.getAllowCredentials());
    }
}
