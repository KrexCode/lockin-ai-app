package com.lockin;

import com.lockin.config.DatabaseUrlEnvironmentPostProcessor;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class DatabaseUrlEnvironmentPostProcessorTest {

    @Test
    @SuppressWarnings("unchecked")
    void convertsNeonPostgresqlUrlToJdbcProperties() throws Exception {
        Method method = DatabaseUrlEnvironmentPostProcessor.class
                .getDeclaredMethod("parseDatabaseUrl", String.class);
        method.setAccessible(true);

        Map<String, Object> props = (Map<String, Object>) method.invoke(
                null,
                "postgresql://neon_user:p%40ssword123@ep-cool-host.us-east-2.aws.neon.tech/neondb?sslmode=require"
        );

        assertThat(props.get("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://ep-cool-host.us-east-2.aws.neon.tech:5432/neondb?sslmode=require");
        assertThat(props.get("spring.datasource.username")).isEqualTo("neon_user");
        assertThat(props.get("spring.datasource.password")).isEqualTo("p@ssword123");
    }

    @Test
    @SuppressWarnings("unchecked")
    void parsesDotEnvLinesWithQuotesAndComments() throws Exception {
        Method method = DatabaseUrlEnvironmentPostProcessor.class
                .getDeclaredMethod("parseDotEnvContent", List.class);
        method.setAccessible(true);

        Map<String, Object> parsed = (Map<String, Object>) method.invoke(
                null,
                List.of(
                        "# Neon comment",
                        "DATABASE_URL=\"postgresql://u:p@ep-host.neon.tech/neondb?sslmode=require\"",
                        "SMTP_PORT=587",
                        "EMPTY_VAL="
                )
        );

        assertThat(parsed.get("DATABASE_URL"))
                .isEqualTo("postgresql://u:p@ep-host.neon.tech/neondb?sslmode=require");
        assertThat(parsed.get("SMTP_PORT")).isEqualTo("587");
        assertThat(parsed.get("EMPTY_VAL")).isEqualTo("");
    }

    @Test
    @SuppressWarnings("unchecked")
    void stripsQuotesAndDefaultsSslModeWhenMissingQueryParams() throws Exception {
        Method method = DatabaseUrlEnvironmentPostProcessor.class
                .getDeclaredMethod("parseDatabaseUrl", String.class);
        method.setAccessible(true);

        Map<String, Object> props = (Map<String, Object>) method.invoke(
                null,
                "\"postgres://dbuser:secret@dpg-host.oregon-postgres.render.com/lockindb\""
        );

        assertThat(props.get("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://dpg-host.oregon-postgres.render.com:5432/lockindb?sslmode=require");
        assertThat(props.get("spring.datasource.username")).isEqualTo("dbuser");
        assertThat(props.get("spring.datasource.password")).isEqualTo("secret");
    }
}
