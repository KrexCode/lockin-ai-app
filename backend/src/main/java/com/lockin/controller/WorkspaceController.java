package com.lockin.controller;

import com.lockin.dto.WorkspaceResponseDto;
import com.lockin.dto.WorkspaceSaveResponseDto;
import com.lockin.dto.WorkspaceUpdateRequestDto;
import com.lockin.security.AuthenticatedUser;
import com.lockin.service.WorkspaceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/workspace")
@RequiredArgsConstructor
public class WorkspaceController {

    private final WorkspaceService workspaceService;

    @GetMapping
    public ResponseEntity<WorkspaceResponseDto> getWorkspace(
            @AuthenticationPrincipal AuthenticatedUser principal
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(workspaceService.getWorkspace(principal));
    }

    @PutMapping
    public ResponseEntity<WorkspaceSaveResponseDto> saveWorkspace(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody WorkspaceUpdateRequestDto request
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(workspaceService.saveWorkspace(principal, request));
    }
}
