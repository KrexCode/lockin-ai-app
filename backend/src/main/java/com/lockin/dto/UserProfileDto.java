package com.lockin.dto;

public record UserProfileDto(
        Long id,
        String fullName,
        String email
) {
}
