package com.lockin;

import com.lockin.entity.OtpPurpose;
import com.lockin.entity.OtpVerificationEntity;
import com.lockin.entity.SessionEntity;
import com.lockin.entity.UserEntity;
import com.lockin.repository.OtpVerificationRepository;
import com.lockin.repository.SessionRepository;
import com.lockin.repository.UserRepository;
import com.lockin.scheduler.CleanupScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class CleanupSchedulerTest {

    @Autowired
    private CleanupScheduler cleanupScheduler;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private OtpVerificationRepository otpRepository;

    @BeforeEach
    void setup() {
        sessionRepository.deleteAll();
        otpRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void purgeExpiredSessionsAndOtpsRemovesOnlyExpiredRows() {
        UserEntity user = userRepository.save(UserEntity.builder()
                .fullName("Cleanup User")
                .email("cleanup@example.com")
                .passwordHash("hash")
                .verified(true)
                .build());

        Instant now = Instant.now();
        sessionRepository.save(SessionEntity.builder()
                .token("expired_tok")
                .user(user)
                .createdAt(now.minus(Duration.ofHours(25)))
                .expiresAt(now.minus(Duration.ofHours(1)))
                .build());
        sessionRepository.save(SessionEntity.builder()
                .token("valid_tok")
                .user(user)
                .createdAt(now)
                .expiresAt(now.plus(Duration.ofHours(23)))
                .build());

        otpRepository.save(OtpVerificationEntity.builder()
                .email("cleanup@example.com")
                .codeHash("h1")
                .purpose(OtpPurpose.REGISTER)
                .createdAt(now.minus(Duration.ofMinutes(20)))
                .expiresAt(now.minus(Duration.ofMinutes(10)))
                .used(false)
                .build());
        otpRepository.save(OtpVerificationEntity.builder()
                .email("cleanup@example.com")
                .codeHash("h2")
                .purpose(OtpPurpose.REGISTER)
                .createdAt(now)
                .expiresAt(now.plus(Duration.ofMinutes(9)))
                .used(false)
                .build());

        cleanupScheduler.purgeExpiredSessionsAndOtps();

        assertThat(sessionRepository.findById("expired_tok")).isEmpty();
        assertThat(sessionRepository.findById("valid_tok")).isPresent();
        assertThat(otpRepository.count()).isEqualTo(1);
    }
}
