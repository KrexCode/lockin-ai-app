package com.lockin.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public record AiChatRequestDto(
        @NotBlank(message = "Message is required.")
        @Size(max = 1000, message = "Message is too long.")
        String message,

        @Valid
        @Size(max = 20, message = "Conversation history is too long.")
        List<AiHistoryMessageDto> history,

        Map<String, Object> appContext,

        @Size(max = 20)
        String localDate
) {
    public record AiHistoryMessageDto(
            @Size(max = 20) String role,
            @Size(max = 1000) String text
    ) {
    }
}
