package com.lockin.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequestOtpDto(
        @NotBlank(message = "Full name is required.")
        @Size(min = 1, max = 120, message = "Full name must be between 1 and 120 characters.")
        String fullName,

        @NotBlank(message = "Email address is required.")
        @Email(message = "Please enter a valid email address.")
        @Size(max = 255, message = "Email address is too long.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(min = 6, max = 128, message = "Password must be at least 6 characters.")
        String password
) {
}
