package com.lockin.controller;

import com.lockin.dto.*;
import com.lockin.security.AuthenticatedUser;
import com.lockin.security.CookieHelper;
import com.lockin.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final CookieHelper cookieHelper;

    @PostMapping("/register/request-otp")
    public ResponseEntity<OtpRequestResponse> requestRegisterOtp(
            @Valid @RequestBody RegisterRequestOtpDto request
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(authService.requestRegisterOtp(request));
    }

    @PostMapping("/register/verify-otp")
    public ResponseEntity<AuthResponse> verifyRegisterOtp(
            @Valid @RequestBody RegisterVerifyOtpDto request,
            HttpServletRequest servletRequest
    ) {
        AuthService.SessionIssueResult result = authService.verifyRegisterOtp(request);
        ResponseCookie cookie = cookieHelper.buildSessionCookie(
                servletRequest,
                result.session().getToken(),
                result.session().getExpiresAt()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .cacheControl(CacheControl.noStore())
                .body(result.response());
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequestDto request,
            HttpServletRequest servletRequest
    ) {
        AuthService.SessionIssueResult result = authService.login(request);
        ResponseCookie cookie = cookieHelper.buildSessionCookie(
                servletRequest,
                result.session().getToken(),
                result.session().getExpiresAt()
        );
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .cacheControl(CacheControl.noStore())
                .body(result.response());
    }

    @PostMapping("/logout")
    public ResponseEntity<AuthResponse> logout(
            @AuthenticationPrincipal AuthenticatedUser principal,
            HttpServletRequest servletRequest
    ) {
        String token = principal != null ? principal.sessionToken() : cookieHelper.extractSessionToken(servletRequest);
        authService.logout(token);
        ResponseCookie clearCookie = cookieHelper.clearSessionCookie(servletRequest);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearCookie.toString())
                .cacheControl(CacheControl.noStore())
                .body(new AuthResponse(true, null, null, null, null, "Signed out successfully."));
    }

    @GetMapping("/me")
    public ResponseEntity<AuthResponse> me(@AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(authService.getCurrentUser(principal));
    }

    @PostMapping("/forgot/request-otp")
    public ResponseEntity<OtpRequestResponse> requestForgotOtp(
            @Valid @RequestBody ForgotRequestOtpDto request
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(authService.requestForgotPasswordOtp(request));
    }

    @PostMapping("/forgot/reset-password")
    public ResponseEntity<AuthResponse> resetPassword(
            @Valid @RequestBody ForgotResetPasswordDto request,
            HttpServletRequest servletRequest
    ) {
        AuthResponse response = authService.resetPasswordWithOtp(request);
        ResponseCookie clearCookie = cookieHelper.clearSessionCookie(servletRequest);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, clearCookie.toString())
                .cacheControl(CacheControl.noStore())
                .body(response);
    }

    @PostMapping("/change-password")
    public ResponseEntity<AuthResponse> changePassword(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody ChangePasswordDto request,
            HttpServletRequest servletRequest
    ) {
        AuthService.SessionIssueResult result = authService.changePassword(principal, request);
        ResponseCookie cookie = cookieHelper.buildSessionCookie(
                servletRequest,
                result.session().getToken(),
                result.session().getExpiresAt()
        );
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .cacheControl(CacheControl.noStore())
                .body(result.response());
    }
}
