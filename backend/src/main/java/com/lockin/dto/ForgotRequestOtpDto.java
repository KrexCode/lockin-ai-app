package com.lockin.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record ForgotRequestOtpDto(
        @NotBlank(message = "Registered email address is required.")
        @Email(message = "Please enter a valid email address.")
        String email
) {
}
