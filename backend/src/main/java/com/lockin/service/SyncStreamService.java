package com.lockin.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Slf4j
@Service
public class SyncStreamService {

    private final Map<Long, CopyOnWriteArrayList<SseEmitter>> emittersByUser = new ConcurrentHashMap<>();

    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(300_000L);
        CopyOnWriteArrayList<SseEmitter> list =
                emittersByUser.computeIfAbsent(userId, ignored -> new CopyOnWriteArrayList<>());
        list.add(emitter);

        Runnable cleanup = () -> removeEmitter(userId, emitter);
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(ex -> cleanup.run());

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data(Map.of("status", "connected", "timestamp", Instant.now().toString()),
                            MediaType.APPLICATION_JSON));
        } catch (IOException ex) {
            removeEmitter(userId, emitter);
        }

        return emitter;
    }

    public void broadcastWorkspaceUpdated(Long userId, Instant savedAt, String sourceClientId) {
        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.get(userId);
        if (list == null || list.isEmpty()) {
            return;
        }

        Map<String, Object> payload = Map.of(
                "updatedAt", savedAt.toString(),
                "sourceClientId", sourceClientId == null ? "" : sourceClientId
        );

        for (SseEmitter emitter : list) {
            try {
                emitter.send(SseEmitter.event()
                        .name("workspace-updated")
                        .data(payload, MediaType.APPLICATION_JSON));
            } catch (Exception ex) {
                removeEmitter(userId, emitter);
            }
        }
    }

    private void removeEmitter(Long userId, SseEmitter emitter) {
        CopyOnWriteArrayList<SseEmitter> list = emittersByUser.get(userId);
        if (list != null) {
            list.remove(emitter);
            if (list.isEmpty()) {
                emittersByUser.remove(userId, list);
            }
        }
    }
}
