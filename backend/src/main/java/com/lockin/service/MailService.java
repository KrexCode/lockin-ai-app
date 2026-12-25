package com.lockin.service;

import com.lockin.config.AppProperties;
import com.lockin.entity.OtpPurpose;
import com.lockin.exception.ApiException;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;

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
                || "127.0.0.1".equalsIgnoreCase(mailHost.trim()));
        boolean hasCreds = mailUsername != null && !mailUsername.isBlank()
                && mailPassword != null && !mailPassword.isBlank();
        boolean smtpConfigured = hasHost && (isLocalRelay || hasCreds);
        boolean devMode = appProperties.getMail().isDevMode() || !smtpConfigured;

        String subject = purpose == OtpPurpose.REGISTER
                ? "LockIn — Verify Your Account (OTP Code)"
                : "LockIn — Password Reset Code";

        String greeting = (fullName != null && !fullName.isBlank()) ? "Hi " + fullName.trim() + "," : "Hi there,";
        String actionText = purpose == OtpPurpose.REGISTER
                ? "Use this 6-digit verification code to activate your LockIn account:"
                : "Use this 6-digit code to reset your LockIn password:";

        long ttlMinutes = appProperties.getOtp().getTtlMinutes();
        int maxAttempts = appProperties.getOtp().getMaxAttempts();

        String plainBody = """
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
                ttlMinutes,
                maxAttempts
        );

        String htmlBody = buildHtmlOtpEmail(greeting, actionText, otpCode, ttlMinutes, maxAttempts);

        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (smtpConfigured && sender != null) {
            normalizeGmailAppPasswordIfNeeded(sender);
            String fromAddress = resolveFromAddress();
            try {
                MimeMessage mimeMessage = sender.createMimeMessage();
                if (mimeMessage != null) {
                    MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, StandardCharsets.UTF_8.name());
                    setFromSafe(helper, fromAddress);
                    helper.setTo(toEmail);
                    helper.setSubject(subject);
                    helper.setText(plainBody, htmlBody);
                    sender.send(mimeMessage);
                } else {
                    SimpleMailMessage message = new SimpleMailMessage();
                    message.setFrom(fromAddress);
                    message.setTo(toEmail);
                    message.setSubject(subject);
                    message.setText(plainBody);
                    sender.send(message);
                }
                log.info("Dispatched {} OTP email to {}", purpose, toEmail);
            } catch (MailException | MessagingException ex) {
                if (!devMode) {
                    log.error("Failed to send {} OTP email to {}", purpose, toEmail, ex);
                    throw new ApiException(HttpStatus.BAD_GATEWAY,
                            "Could not send verification email right now. Please verify SMTP settings or try again.");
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

    private void normalizeGmailAppPasswordIfNeeded(JavaMailSender sender) {
        if (sender instanceof JavaMailSenderImpl impl
                && mailHost != null
                && mailHost.toLowerCase().contains("gmail")
                && impl.getPassword() != null
                && impl.getPassword().contains(" ")) {
            // Google displays 16-char App Passwords with spaces; strip whitespace automatically.
            impl.setPassword(impl.getPassword().replaceAll("\\s+", ""));
        }
    }

    private String resolveFromAddress() {
        String configuredFrom = appProperties.getMail().getFrom();
        if (configuredFrom != null && !configuredFrom.isBlank()) {
            return configuredFrom.trim();
        }
        if (mailUsername != null && !mailUsername.isBlank()) {
            return mailUsername.trim();
        }
        return "no-reply@lockin.app";
    }

    private static void setFromSafe(MimeMessageHelper helper, String fromAddress) throws MessagingException {
        try {
            helper.setFrom(fromAddress, "LockIn");
        } catch (UnsupportedEncodingException ex) {
            helper.setFrom(fromAddress);
        }
    }

    private static String buildHtmlOtpEmail(
            String greeting,
            String actionText,
            String otpCode,
            long ttlMinutes,
            int maxAttempts
    ) {
        String safeGreeting = HtmlUtils.htmlEscape(greeting);
        String safeAction = HtmlUtils.htmlEscape(actionText);
        String safeCode = HtmlUtils.htmlEscape(otpCode);

        return """
                <!DOCTYPE html>
                <html lang="en">
                <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
                  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;">
                    <div style="font-size:20px;font-weight:800;color:#4f46e5;margin-bottom:6px;">LockIn</div>
                    <div style="font-size:12px;color:#64748b;margin-bottom:20px;">Daily Personal Progress Tracker</div>
                    <p style="font-size:15px;margin:0 0 12px;">%s</p>
                    <p style="font-size:14px;color:#334155;margin:0 0 20px;line-height:1.5;">%s</p>
                    <div style="text-align:center;background:#f1f5f9;border:1px dashed #94a3b8;border-radius:12px;padding:16px;margin:0 0 20px;">
                      <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#1e293b;">%s</span>
                    </div>
                    <p style="font-size:12px;color:#64748b;margin:0 0 8px;line-height:1.5;">
                      This code expires in <strong>%d minutes</strong> and allows up to <strong>%d verification attempts</strong>.
                    </p>
                    <p style="font-size:12px;color:#94a3b8;margin:0;">
                      If you did not request this code, you can safely ignore this email.
                    </p>
                  </div>
                </body>
                </html>
                """.formatted(safeGreeting, safeAction, safeCode, ttlMinutes, maxAttempts);
    }
}
