package com.lockin.dto;

import java.util.List;
import java.util.Map;

public record AiChatResponseDto(
        boolean ok,
        boolean configured,
        String provider,
        String model,
        String reply,
        String actionType,
        Map<String, Object> actionPayload,
        List<AiQuickReplyDto> quickReplies
) {
    public record AiQuickReplyDto(
            String label,
            String prompt,
            String style
    ) {
    }
}
