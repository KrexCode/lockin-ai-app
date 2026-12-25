package com.lockin.service;

import com.lockin.config.AppProperties;
import com.lockin.entity.OtpPurpose;
import com.lockin.exception.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class MailService {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final AppProperties appProperties;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    public record MailResult(boolean devMode, String devOtp) {
    }

    public MailResult sendOtpEmail(String toEmail, String fullName, String otpCode, OtpPurpose purpose) {
        boolean hasHost = mailHost != null && !mailHost.isBlank();
        boolean isLocalRelay = hasHost && ("localhost".equalsIgnoreCase(mailHost.trim())
                || "127.0.0.1".equals(mailHost.trim()));
        boolean hasCreds = mailUsername != null && !mailUsername.isBlank()
                && mailPassword != null && !mailPassword.isBlank();
        boolean smtpConfigured = hasHost && (isLocalRelay || hasCreds);
        boolean devMode = appProperties.getMail().isDevMode() || !smtpConfigured;

        String subject = purpose == OtpPurpose.REGISTER
                ? "LockIn — Verify Your Account (OTP Code)"
                : "LockIn — Password Reset Code";

        String greeting = (fullName != null && !fullName.isBlank()) ? "Hi " + fullName + "," : "Hi there,";
        String actionText = purpose == OtpPurpose.REGISTER
                ? "Use this 6-digit verification code to activate your LockIn account:"
                : "Use this 6-digit code to reset your LockIn password:";

        String body = """
                %s

                %s

                    %s

                This code expires in %d minutes and allows up to %d verification attempts.
                If you did not request this, you can safely ignore this message.

                — LockIn Daily Personal Progress Tracker
                """.formatted(
                greeting,
                actionText,
                otpCode,
                appProperties.getOtp().getTtlMinutes(),
                appProperties.getOtp().getMaxAttempts());

        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (smtpConfigured && sender != null) {
            try {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(appProperties.getMail().getFrom());
                message.setTo(toEmail);
                message.setSubject(subject);
                message.setText(body);
                sender.send(message);
                log.info("Dispatched {} OTP email to {}", purpose, toEmail);
            } catch (MailException ex) {
                if (!devMode) {
                    log.error("Failed to send {} OTP email to {}", purpose, toEmail, ex);
                    throw new ApiException(HttpStatus.BAD_GATEWAY,
                            "Could not send verification email right now. Please try again later.");
                }
                log.warn("SMTP send skipped/failed in dev mode for {} ({}): {}", toEmail, purpose, ex.getMessage());
            }
        }

        if (devMode) {
            log.info("[DEV MAIL MODE] {} OTP for {} -> {}", purpose, toEmail, otpCode);
            return new MailResult(true, otpCode);
        }

        return new MailResult(false, null);
    }
}
