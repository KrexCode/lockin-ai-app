package com.lockin.dto;

import java.time.Instant;

public record WorkspaceSaveResponseDto(
        boolean ok,
        Instant savedAt
) {
}
