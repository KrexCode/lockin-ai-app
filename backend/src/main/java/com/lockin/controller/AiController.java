package com.lockin.controller;

import com.lockin.dto.AiChatRequestDto;
import com.lockin.dto.AiChatResponseDto;
import com.lockin.security.AuthenticatedUser;
import com.lockin.service.AiService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final AiService aiService;

    @PostMapping("/chat")
    public ResponseEntity<AiChatResponseDto> chat(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody AiChatRequestDto request
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(aiService.chat(principal, request));
    }
}
