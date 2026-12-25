package com.lockin.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.Profiles;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads git-ignored .env variables for local runs (without overriding OS env vars)
 * and converts Neon/libpq DATABASE_URL (postgresql://user:pass@host/db?sslmode=require)
 * into Spring DataSource JDBC properties.
 */
public class DatabaseUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String DOTENV_SOURCE_NAME = "lockinDotEnvProperties";
    private static final String DB_URL_SOURCE_NAME = "neonDatabaseUrlProperties";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        if (environment.acceptsProfiles(Profiles.of("test"))) {
            return;
        }

        Map<String, Object> dotEnvProps = loadDotEnvIfPresent();
        if (!dotEnvProps.isEmpty()) {
            // Add after OS env / system properties so explicit container env vars always win
            environment.getPropertySources().addLast(new MapPropertySource(DOTENV_SOURCE_NAME, dotEnvProps));
        }

        // Auto-activate prod profile on Render when SPRING_PROFILES_ACTIVE is not explicitly set
        String explicitProfiles = firstNonBlank(
                environment.getProperty("spring.profiles.active"),
                System.getenv("SPRING_PROFILES_ACTIVE")
        );
        if (explicitProfiles == null && "true".equalsIgnoreCase(System.getenv("RENDER"))
                && environment.getActiveProfiles().length == 0) {
            environment.addActiveProfile("prod");
        }

        String rawUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL"),
                System.getenv("DATABASE_URL")
        );
        if (rawUrl == null || rawUrl.isBlank()) {
            return;
        }

        Map<String, Object> dbProps = parseDatabaseUrl(rawUrl.trim());
        if (!dbProps.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource(DB_URL_SOURCE_NAME, dbProps));
        }
    }

    static Map<String, Object> loadDotEnvIfPresent() {
        for (Path candidate : List.of(Path.of(".env"), Path.of("..", ".env"))) {
            if (Files.isRegularFile(candidate)) {
                try {
                    return parseDotEnvContent(Files.readAllLines(candidate, StandardCharsets.UTF_8));
                } catch (IOException ignored) {
                    return Map.of();
                }
            }
        }
        return Map.of();
    }

    static Map<String, Object> parseDotEnvContent(List<String> lines) {
        Map<String, Object> map = new HashMap<>();
        if (lines == null) {
            return map;
        }
        for (String rawLine : lines) {
            if (rawLine == null) {
                continue;
            }
            String line = rawLine.trim();
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            if (line.startsWith("export ")) {
                line = line.substring("export ".length()).trim();
            }
            int eqIdx = line.indexOf('=');
            if (eqIdx <= 0) {
                continue;
            }
            String key = line.substring(0, eqIdx).trim();
            String value = line.substring(eqIdx + 1).trim();
            if ((value.startsWith("\"") && value.endsWith("\"") && value.length() >= 2)
                    || (value.startsWith("'") && value.endsWith("'") && value.length() >= 2)) {
                value = value.substring(1, value.length() - 1);
            }
            if (!key.isEmpty()) {
                map.put(key, value);
            }
        }
        return map;
    }

    static Map<String, Object> parseDatabaseUrl(String rawUrl) {
        Map<String, Object> props = new HashMap<>();
        if (rawUrl == null || rawUrl.isBlank()) {
            return props;
        }

        String trimmed = stripQuotes(rawUrl.trim());
        if (trimmed.isEmpty()) {
            return props;
        }

        if (trimmed.startsWith("jdbc:")) {
            props.put("spring.datasource.url", trimmed);
            return props;
        }

        String normalized = trimmed.startsWith("postgres://")
                ? "postgresql://" + trimmed.substring("postgres://".length())
                : trimmed;

        URI uri = URI.create(normalized);
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            return props;
        }

        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String path = uri.getRawPath() == null ? "" : uri.getRawPath();
        String query = uri.getRawQuery();

        StringBuilder jdbcUrl = new StringBuilder("jdbc:postgresql://")
                .append(host)
                .append(":")
                .append(port)
                .append(path);
        if (query != null && !query.isBlank()) {
            jdbcUrl.append("?").append(query);
        } else {
            jdbcUrl.append("?sslmode=require");
        }
        props.put("spring.datasource.url", jdbcUrl.toString());

        String userInfo = uri.getRawUserInfo();
        if (userInfo != null && !userInfo.isBlank()) {
            int colonIdx = userInfo.indexOf(':');
            if (colonIdx >= 0) {
                props.put("spring.datasource.username", decode(userInfo.substring(0, colonIdx)));
                props.put("spring.datasource.password", decode(userInfo.substring(colonIdx + 1)));
            } else {
                props.put("spring.datasource.username", decode(userInfo));
            }
        }
        return props;
    }

    private static String stripQuotes(String value) {
        if ((value.startsWith("\"") && value.endsWith("\"") && value.length() >= 2)
                || (value.startsWith("'") && value.endsWith("'") && value.length() >= 2)) {
            return value.substring(1, value.length() - 1).trim();
        }
        return value;
    }

    private static String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a;
        if (b != null && !b.isBlank()) return b;
        return null;
    }
}
