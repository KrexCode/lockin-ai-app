package com.lockin.dto;

import jakarta.validation.constraints.NotNull;

import java.util.Map;

public record WorkspaceUpdateRequestDto(
        @NotNull(message = "Workspace data payload is required.")
        Map<String, Object> data,

        String clientId
) {
}
