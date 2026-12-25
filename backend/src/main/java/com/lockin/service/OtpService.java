package com.lockin.service;

import com.lockin.config.AppProperties;
import com.lockin.entity.OtpPurpose;
import com.lockin.entity.OtpVerificationEntity;
import com.lockin.exception.ApiException;
import com.lockin.repository.OtpVerificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class OtpService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final OtpVerificationRepository otpRepository;
    private final PasswordEncoder passwordEncoder;
    private final AppProperties appProperties;
    private final MailService mailService;

    public record IssuedOtp(MailService.MailResult mailResult, long expiresInMinutes, long cooldownSeconds) {
    }

    @Transactional
    public IssuedOtp issueOtp(
            String normalizedEmail,
            String fullName,
            String pendingPasswordHash,
            OtpPurpose purpose
    ) {
        long cooldownSeconds = appProperties.getOtp().getResendCooldownSeconds();
        if (cooldownSeconds > 0) {
            Optional<OtpVerificationEntity> latest =
                    otpRepository.findTopByEmailIgnoreCaseAndPurposeOrderByCreatedAtDesc(normalizedEmail, purpose);
            if (latest.isPresent()) {
                long elapsed = Duration.between(latest.get().getCreatedAt(), Instant.now()).getSeconds();
                if (elapsed < cooldownSeconds) {
                    long remaining = cooldownSeconds - Math.max(0, elapsed);
                    throw new ApiException(
                            HttpStatus.TOO_MANY_REQUESTS,
                            "Please wait " + remaining + " seconds before requesting another OTP.",
                            remaining
                    );
                }
            }
        }

        otpRepository.invalidateActiveOtps(normalizedEmail, purpose);

        String rawCode = String.format("%06d", 100_000 + SECURE_RANDOM.nextInt(900_000));
        long ttlMinutes = appProperties.getOtp().getTtlMinutes();
        Instant now = Instant.now();

        OtpVerificationEntity entity = OtpVerificationEntity.builder()
                .email(normalizedEmail)
                .fullName(fullName)
                .passwordHashPending(pendingPasswordHash)
                .codeHash(passwordEncoder.encode(rawCode))
                .purpose(purpose)
                .attempts(0)
                .expiresAt(now.plus(Duration.ofMinutes(ttlMinutes)))
                .used(false)
                .createdAt(now)
                .build();
        otpRepository.save(entity);

        MailService.MailResult mailResult = mailService.sendOtpEmail(normalizedEmail, fullName, rawCode, purpose);
        return new IssuedOtp(mailResult, ttlMinutes, cooldownSeconds);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public OtpVerificationEntity verifyAndConsumeOtp(String normalizedEmail, String rawCode, OtpPurpose purpose) {
        OtpVerificationEntity otp = otpRepository
                .findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(normalizedEmail, purpose)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "No active OTP found. Please request a new verification code."
                ));

        Instant now = Instant.now();
        if (!otp.getExpiresAt().isAfter(now)) {
            otp.setUsed(true);
            otpRepository.save(otp);
            throw new ApiException(HttpStatus.BAD_REQUEST, "This OTP has expired. Please request a new code.");
        }

        int maxAttempts = appProperties.getOtp().getMaxAttempts();
        if (otp.getAttempts() >= maxAttempts) {
            otp.setUsed(true);
            otpRepository.save(otp);
            throw new ApiException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Maximum verification attempts exceeded. Please request a new OTP."
            );
        }

        if (!passwordEncoder.matches(rawCode.trim(), otp.getCodeHash())) {
            int nextAttempts = otp.getAttempts() + 1;
            otp.setAttempts(nextAttempts);
            if (nextAttempts >= maxAttempts) {
                otp.setUsed(true);
            }
            otpRepository.save(otp);
            int remaining = Math.max(0, maxAttempts - nextAttempts);
            if (remaining <= 0) {
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many incorrect attempts. Please request a new OTP."
                );
            }
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid verification code. " + remaining + " attempt(s) remaining."
            );
        }

        otp.setUsed(true);
        return otpRepository.save(otp);
    }
}
