package com.lockin.scheduler;

import com.lockin.repository.OtpVerificationRepository;
import com.lockin.repository.SessionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Slf4j
@Component
@RequiredArgsConstructor
public class CleanupScheduler {

    private final SessionRepository sessionRepository;
    private final OtpVerificationRepository otpRepository;

    @Scheduled(fixedDelayString = "${app.cleanup.fixed-delay-ms:900000}")
    @Transactional
    public void purgeExpiredSessionsAndOtps() {
        Instant now = Instant.now();
        Instant usedOtpCutoff = now.minus(Duration.ofHours(24));

        int deletedSessions = sessionRepository.deleteExpired(now);
        int deletedOtps = otpRepository.deleteExpiredOrStale(now, usedOtpCutoff);

        if (deletedSessions > 0 || deletedOtps > 0) {
            log.info("Cleanup purged {} expired session(s) and {} expired/stale OTP row(s)",
                    deletedSessions, deletedOtps);
        }
    }
}
