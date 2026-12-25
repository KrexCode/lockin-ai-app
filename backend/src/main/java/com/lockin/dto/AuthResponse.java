package com.lockin.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record AuthResponse(
        boolean ok,
        UserProfileDto user,
        Instant expiresAt,
        Map<String, Object> data,
        Instant updatedAt,
        String message
) {
}
