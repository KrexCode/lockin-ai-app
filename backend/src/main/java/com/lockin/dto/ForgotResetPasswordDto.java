package com.lockin.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ForgotResetPasswordDto(
        @NotBlank(message = "Email address is required.")
        @Email(message = "Please enter a valid email address.")
        String email,

        @NotBlank(message = "6-digit OTP code is required.")
        @Pattern(regexp = "^\\d{6}$", message = "OTP code must be a 6-digit number.")
        String code,

        @NotBlank(message = "New password is required.")
        @Size(min = 6, max = 128, message = "New password must be at least 6 characters.")
        String newPassword
) {
}
