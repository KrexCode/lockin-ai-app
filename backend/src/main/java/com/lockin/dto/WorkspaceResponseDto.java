package com.lockin.dto;

import java.time.Instant;
import java.util.Map;

public record WorkspaceResponseDto(
        UserProfileDto user,
        Map<String, Object> data,
        Instant updatedAt,
        Instant expiresAt
) {
}
