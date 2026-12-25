package com.lockin.service;

import com.lockin.dto.*;
import com.lockin.entity.*;
import com.lockin.exception.ApiException;
import com.lockin.repository.UserRepository;
import com.lockin.repository.UserWorkspaceRepository;
import com.lockin.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String DUPLICATE_EMAIL_MSG =
            "An account with this email already exists. Please Sign In or use Forgot Password.";

    private final UserRepository userRepository;
    private final UserWorkspaceRepository workspaceRepository;
    private final OtpService otpService;
    private final SessionService sessionService;
    private final PasswordEncoder passwordEncoder;
    private final SampleDataFactory sampleDataFactory;

    public record SessionIssueResult(AuthResponse response, SessionEntity session) {
    }

    @Transactional
    public OtpRequestResponse requestRegisterOtp(RegisterRequestOtpDto request) {
        String cleanEmail = normalizeEmail(request.email());
        String cleanName = request.fullName().trim();

        if (userRepository.existsByEmailNormalized(cleanEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, DUPLICATE_EMAIL_MSG);
        }

        String pendingPasswordHash = passwordEncoder.encode(request.password());
        OtpService.IssuedOtp issued = otpService.issueOtp(
                cleanEmail,
                cleanName,
                pendingPasswordHash,
                OtpPurpose.REGISTER
        );

        return new OtpRequestResponse(
                true,
                issued.mailResult().devMode()
                        ? "Verification OTP generated (dev mode). Valid for " + issued.expiresInMinutes() + " minutes."
                        : "Verification OTP sent to " + cleanEmail + ". Valid for " + issued.expiresInMinutes() + " minutes.",
                issued.expiresInMinutes(),
                issued.cooldownSeconds(),
                issued.mailResult().devMode(),
                issued.mailResult().devOtp()
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public SessionIssueResult verifyRegisterOtp(RegisterVerifyOtpDto request) {
        String cleanEmail = normalizeEmail(request.email());

        if (userRepository.existsByEmailNormalized(cleanEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, DUPLICATE_EMAIL_MSG);
        }

        OtpVerificationEntity otp = otpService.verifyAndConsumeOtp(cleanEmail, request.code(), OtpPurpose.REGISTER);
        if (otp.getFullName() == null || otp.getPasswordHashPending() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Registration details missing. Please request a new OTP.");
        }

        UserEntity user = UserEntity.builder()
                .fullName(otp.getFullName())
                .email(cleanEmail)
                .passwordHash(otp.getPasswordHashPending())
                .verified(true)
                .build();
        user = userRepository.save(user);

        boolean seedDemo = request.seedDemoData() == null || request.seedDemoData();
        Map<String, Object> initialPayload = sampleDataFactory.createWorkspacePayload(seedDemo);

        UserWorkspaceEntity workspace = UserWorkspaceEntity.builder()
                .userId(user.getId())
                .payload(initialPayload)
                .build();
        workspace = workspaceRepository.save(workspace);

        SessionEntity session = sessionService.createSession(user);
        AuthResponse body = new AuthResponse(
                true,
                toProfile(user),
                session.getExpiresAt(),
                workspace.getPayload(),
                workspace.getUpdatedAt(),
                "Account verified and signed in."
        );
        return new SessionIssueResult(body, session);
    }

    @Transactional
    public SessionIssueResult login(LoginRequestDto request) {
        String cleanEmail = normalizeEmail(request.email());
        UserEntity user = userRepository.findByEmailNormalized(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (!user.isVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Please complete OTP verification before signing in.");
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        UserWorkspaceEntity workspace = workspaceRepository.findById(user.getId())
                .orElseGet(() -> workspaceRepository.save(UserWorkspaceEntity.builder()
                        .userId(user.getId())
                        .payload(sampleDataFactory.createWorkspacePayload(true))
                        .build()));

        SessionEntity session = sessionService.createSession(user);
        AuthResponse body = new AuthResponse(
                true,
                toProfile(user),
                session.getExpiresAt(),
                workspace.getPayload(),
                workspace.getUpdatedAt(),
                null
        );
        return new SessionIssueResult(body, session);
    }

    @Transactional
    public void logout(String token) {
        sessionService.revokeSession(token);
    }

    @Transactional(readOnly = true)
    public AuthResponse getCurrentUser(AuthenticatedUser principal) {
        UserWorkspaceEntity workspace = workspaceRepository.findById(principal.id()).orElse(null);
        return new AuthResponse(
                true,
                new UserProfileDto(principal.id(), principal.fullName(), principal.email()),
                principal.expiresAt(),
                workspace != null ? workspace.getPayload() : sampleDataFactory.createWorkspacePayload(true),
                workspace != null ? workspace.getUpdatedAt() : null,
                null
        );
    }

    @Transactional
    public OtpRequestResponse requestForgotPasswordOtp(ForgotRequestOtpDto request) {
        String cleanEmail = normalizeEmail(request.email());
        UserEntity user = userRepository.findByEmailNormalized(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No account found with that email address."));

        OtpService.IssuedOtp issued = otpService.issueOtp(
                cleanEmail,
                user.getFullName(),
                null,
                OtpPurpose.RESET_PASSWORD
        );

        return new OtpRequestResponse(
                true,
                issued.mailResult().devMode()
                        ? "Password reset OTP generated (dev mode). Valid for " + issued.expiresInMinutes() + " minutes."
                        : "Password reset OTP sent to " + cleanEmail + ". Valid for " + issued.expiresInMinutes() + " minutes.",
                issued.expiresInMinutes(),
                issued.cooldownSeconds(),
                issued.mailResult().devMode(),
                issued.mailResult().devOtp()
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse resetPasswordWithOtp(ForgotResetPasswordDto request) {
        String cleanEmail = normalizeEmail(request.email());
        UserEntity user = userRepository.findByEmailNormalized(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No account found with that email address."));

        otpService.verifyAndConsumeOtp(cleanEmail, request.code(), OtpPurpose.RESET_PASSWORD);

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        // Immediately invalidate all sessions across all devices
        sessionService.revokeAllUserSessions(user.getId());

        return new AuthResponse(
                true,
                null,
                null,
                null,
                null,
                "Password reset successful. All existing sessions have been signed out. Please sign in."
        );
    }

    @Transactional
    public SessionIssueResult changePassword(AuthenticatedUser principal, ChangePasswordDto request) {
        UserEntity user = userRepository.findById(principal.id())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found."));

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        // Revoke all sessions (invalidates other devices) and issue one fresh 24h session for current device
        sessionService.revokeAllUserSessions(user.getId());
        SessionEntity freshSession = sessionService.createSession(user);

        AuthResponse body = new AuthResponse(
                true,
                toProfile(user),
                freshSession.getExpiresAt(),
                null,
                null,
                "Password changed successfully. Other devices were signed out."
        );
        return new SessionIssueResult(body, freshSession);
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static UserProfileDto toProfile(UserEntity user) {
        return new UserProfileDto(user.getId(), user.getFullName(), user.getEmail());
    }
}
