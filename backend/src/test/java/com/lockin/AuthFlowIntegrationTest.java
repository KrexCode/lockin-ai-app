package com.lockin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lockin.entity.SessionEntity;
import com.lockin.repository.OtpVerificationRepository;
import com.lockin.repository.SessionRepository;
import com.lockin.repository.UserRepository;
import com.lockin.repository.UserWorkspaceRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private OtpVerificationRepository otpRepository;

    @Autowired
    private UserWorkspaceRepository workspaceRepository;

    @BeforeEach
    void cleanDb() {
        sessionRepository.deleteAll();
        otpRepository.deleteAll();
        workspaceRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void fullOtpRegister_DuplicateConflict_24hExpiry_ChangePassword_ForgotPassword_Flow() throws Exception {
        // 1. Request OTP for registration
        MvcResult otpReqResult = mockMvc.perform(post("/api/auth/register/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Aarav Mehta",
                                "email", "Aarav@Example.com",
                                "password", "secret123"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.devMode").value(true))
                .andReturn();

        String devOtp = objectMapper.readTree(otpReqResult.getResponse().getContentAsString())
                .get("devOtp").asText();
        assertThat(devOtp).matches("\\d{6}");

        // 2. Wrong OTP should fail and decrement remaining attempts
        String wrongOtp = devOtp.equals("111111") ? "222222" : "111111";
        mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@example.com",
                                "code", wrongOtp,
                                "seedDemoData", true
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("4 attempt(s) remaining")));

        // 3. Verify with correct OTP -> creates account, seeds demo data, sets 24h HttpOnly cookie
        MvcResult verifyResult = mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@example.com",
                                "code", devOtp,
                                "seedDemoData", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.email").value("aarav@example.com"))
                .andExpect(jsonPath("$.data.habits").isArray())
                .andReturn();

        Cookie sessionCookie = verifyResult.getResponse().getCookie("lockin_session");
        assertThat(sessionCookie).isNotNull();
        assertThat(sessionCookie.isHttpOnly()).isTrue();

        JsonNode verifyJson = objectMapper.readTree(verifyResult.getResponse().getContentAsString());
        Instant expiresAt = Instant.parse(verifyJson.get("expiresAt").asText());
        long hours = Duration.between(Instant.now(), expiresAt).toHours();
        assertThat(hours).isBetween(23L, 24L);

        // 4. Duplicate registration (case-insensitive) -> 409 Conflict
        mockMvc.perform(post("/api/auth/register/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Duplicate",
                                "email", "AARAV@EXAMPLE.COM",
                                "password", "password999"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("Sign In")));

        // 5. GET /api/auth/me restores user & workspace from DB cookie
        mockMvc.perform(get("/api/auth/me").cookie(sessionCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.fullName").value("Aarav Mehta"));

        // 6. Save & retrieve workspace
        Map<String, Object> updatedPayload = Map.of(
                "habits", List.of(Map.of("id", "h_custom", "name", "Run 5km", "category", "Health")),
                "logs", Map.of("2026-12-23", List.of("h_custom")),
                "challenges", List.of(),
                "uiPrefs", Map.of("theme", "light"),
                "schemaVersion", 3
        );
        mockMvc.perform(put("/api/workspace")
                        .cookie(sessionCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("data", updatedPayload))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));

        mockMvc.perform(get("/api/workspace").cookie(sessionCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.habits[0].name").value("Run 5km"))
                .andExpect(jsonPath("$.data.uiPrefs.theme").value("light"));

        // 7. Second device login creates second session
        MvcResult secondLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@example.com",
                                "password", "secret123"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        Cookie device2Cookie = secondLogin.getResponse().getCookie("lockin_session");
        assertThat(device2Cookie).isNotNull();

        // 8. Change password on device 1 -> invalidates device 2, keeps device 1 signed in
        MvcResult changePwdResult = mockMvc.perform(post("/api/auth/change-password")
                        .cookie(sessionCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "currentPassword", "secret123",
                                "newPassword", "newPass456"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andReturn();
        Cookie rotatedDevice1Cookie = changePwdResult.getResponse().getCookie("lockin_session");
        assertThat(rotatedDevice1Cookie).isNotNull();

        mockMvc.perform(get("/api/auth/me").cookie(device2Cookie))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/auth/me").cookie(rotatedDevice1Cookie))
                .andExpect(status().isOk());

        // 9. Strict 24-hour expiration -> 401 when expiresAt <= now
        SessionEntity storedSession = sessionRepository.findById(rotatedDevice1Cookie.getValue()).orElseThrow();
        storedSession.setExpiresAt(Instant.now().minusSeconds(10));
        sessionRepository.save(storedSession);

        mockMvc.perform(get("/api/workspace").cookie(rotatedDevice1Cookie))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message", containsString("24-hour session has expired")));

        // 10. Forgot password OTP flow -> resets password and revokes any active sessions
        MvcResult freshLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@example.com",
                                "password", "newPass456"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        Cookie activeBeforeReset = freshLogin.getResponse().getCookie("lockin_session");

        MvcResult forgotOtpRes = mockMvc.perform(post("/api/auth/forgot/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", "aarav@example.com"))))
                .andExpect(status().isOk())
                .andReturn();
        String resetOtp = objectMapper.readTree(forgotOtpRes.getResponse().getContentAsString())
                .get("devOtp").asText();

        mockMvc.perform(post("/api/auth/forgot/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@example.com",
                                "code", resetOtp,
                                "newPassword", "brandNew789"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true));

        mockMvc.perform(get("/api/auth/me").cookie(activeBeforeReset))
                .andExpect(status().isUnauthorized());

        MvcResult finalLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "aarav@example.com",
                                "password", "brandNew789"
                        ))))
                .andExpect(status().isOk())
                .andReturn();

        Cookie finalCookie = finalLogin.getResponse().getCookie("lockin_session");
        mockMvc.perform(post("/api/auth/logout").cookie(finalCookie))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/auth/me").cookie(finalCookie))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void otpMaxFiveAttempts_BlocksAfterFifthWrongCode() throws Exception {
        mockMvc.perform(post("/api/auth/register/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Max Test",
                                "email", "max@example.com",
                                "password", "password123"
                        ))))
                .andExpect(status().isOk());

        for (int i = 1; i <= 4; i++) {
            mockMvc.perform(post("/api/auth/register/verify-otp")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "email", "max@example.com",
                                    "code", "000000"
                            ))))
                    .andExpect(status().isBadRequest());
        }

        mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "max@example.com",
                                "code", "000000"
                        ))))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void seedDemoDataFalseCreatesEmptyWorkspaceAndSseRequiresAuth() throws Exception {
        mockMvc.perform(get("/api/sync/stream"))
                .andExpect(status().isUnauthorized());

        MvcResult otpReqResult = mockMvc.perform(post("/api/auth/register/request-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Empty Start",
                                "email", "empty@example.com",
                                "password", "password123"
                        ))))
                .andExpect(status().isOk())
                .andReturn();

        String devOtp = objectMapper.readTree(otpReqResult.getResponse().getContentAsString())
                .get("devOtp").asText();

        MvcResult verifyRes = mockMvc.perform(post("/api/auth/register/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "empty@example.com",
                                "code", devOtp,
                                "seedDemoData", false
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.habits").isEmpty())
                .andExpect(jsonPath("$.data.challenges").isEmpty())
                .andReturn();

        Cookie cookie = verifyRes.getResponse().getCookie("lockin_session");
        mockMvc.perform(get("/api/sync/stream").cookie(cookie))
                .andExpect(status().isOk());
    }

    @Test
    void rootAndHealthEndpointsReturnUpWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("lockin-backend"));

        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }
}
