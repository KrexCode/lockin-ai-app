package com.lockin.service;

import com.lockin.dto.UserProfileDto;
import com.lockin.dto.WorkspaceResponseDto;
import com.lockin.dto.WorkspaceSaveResponseDto;
import com.lockin.dto.WorkspaceUpdateRequestDto;
import com.lockin.entity.UserWorkspaceEntity;
import com.lockin.repository.UserWorkspaceRepository;
import com.lockin.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class WorkspaceService {

    private final UserWorkspaceRepository workspaceRepository;
    private final SampleDataFactory sampleDataFactory;
    private final SyncStreamService syncStreamService;

    @Transactional
    public WorkspaceResponseDto getWorkspace(AuthenticatedUser principal) {
        UserWorkspaceEntity workspace = workspaceRepository.findById(principal.id())
                .orElseGet(() -> workspaceRepository.save(UserWorkspaceEntity.builder()
                        .userId(principal.id())
                        .payload(sampleDataFactory.createWorkspacePayload(true))
                        .build()));

        return new WorkspaceResponseDto(
                new UserProfileDto(principal.id(), principal.fullName(), principal.email()),
                workspace.getPayload(),
                workspace.getUpdatedAt(),
                principal.expiresAt()
        );
    }

    @Transactional
    public WorkspaceSaveResponseDto saveWorkspace(AuthenticatedUser principal, WorkspaceUpdateRequestDto request) {
        Map<String, Object> cleanPayload = new LinkedHashMap<>(request.data());
        UserWorkspaceEntity entity = workspaceRepository.findById(principal.id())
                .orElseGet(() -> UserWorkspaceEntity.builder()
                        .userId(principal.id())
                        .build());

        entity.setPayload(cleanPayload);
        entity.setUpdatedAt(Instant.now());
        UserWorkspaceEntity saved = workspaceRepository.saveAndFlush(entity);

        syncStreamService.broadcastWorkspaceUpdated(
                principal.id(),
                saved.getUpdatedAt(),
                request.clientId()
        );

        return new WorkspaceSaveResponseDto(true, saved.getUpdatedAt());
    }
}
