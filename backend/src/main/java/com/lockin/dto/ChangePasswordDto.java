package com.lockin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordDto(
        @NotBlank(message = "Current password is required.")
        @Size(max = 128)
        String currentPassword,

        @NotBlank(message = "New password is required.")
        @Size(min = 6, max = 128, message = "New password must be at least 6 characters.")
        String newPassword
) {
}
