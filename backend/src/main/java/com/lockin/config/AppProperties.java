package com.lockin.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Cors cors = new Cors();
    private Mail mail = new Mail();
    private Session session = new Session();
    private Otp otp = new Otp();
    private Ai ai = new Ai();

    @Getter
    @Setter
    public static class Cors {
        private List<String> allowedOrigins = new ArrayList<>(List.of("http://localhost:5173"));
    }

    @Getter
    @Setter
    public static class Mail {
        private boolean devMode = true;
        private String from = "no-reply@lockin.app";
    }

    @Getter
    @Setter
    public static class Session {
        private String cookieName = "lockin_session";
        private long ttlHours = 24;
        private boolean cookieSecure = false;
        private String cookieSameSite = "Lax";
    }

    @Getter
    @Setter
    public static class Otp {
        private long ttlMinutes = 10;
        private int maxAttempts = 5;
        private long resendCooldownSeconds = 60;
    }

    @Getter
    @Setter
    public static class Ai {
        private String provider = "gemini";
        private String apiKey = "";
        private String model = "gemini-2.5-flash";
        private String endpoint = "";
        private int timeoutSeconds = 20;
    }
}
