package com.lockin.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RegisterVerifyOtpDto(
        @NotBlank(message = "Email address is required.")
        @Email(message = "Please enter a valid email address.")
        String email,

        @NotBlank(message = "6-digit OTP code is required.")
        @Pattern(regexp = "^\\d{6}$", message = "OTP code must be a 6-digit number.")
        String code,

        Boolean seedDemoData
) {
}
