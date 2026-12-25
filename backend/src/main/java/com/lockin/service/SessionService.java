package com.lockin.service;

import com.lockin.config.AppProperties;
import com.lockin.entity.SessionEntity;
import com.lockin.entity.UserEntity;
import com.lockin.repository.SessionRepository;
import com.lockin.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class SessionService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final SessionRepository sessionRepository;
    private final AppProperties appProperties;

    public record SessionLookupResult(AuthenticatedUser user, boolean expiredOrInvalid) {
    }

    @Transactional
    public SessionLookupResult authenticateToken(String token) {
        if (token == null || token.isBlank()) {
            return new SessionLookupResult(null, false);
        }
        Optional<SessionEntity> found = sessionRepository.findByTokenWithUser(token);
        if (found.isEmpty()) {
            return new SessionLookupResult(null, true);
        }
        SessionEntity session = found.get();
        UserEntity user = session.getUser();
        Instant now = Instant.now();

        // Strictly enforce original 24-hour expiration without sliding refresh
        if (session.getExpiresAt().isAfter(now) && user != null && user.isVerified()) {
            return new SessionLookupResult(
                    new AuthenticatedUser(
                            user.getId(),
                            user.getFullName(),
                            user.getEmail(),
                            session.getToken(),
                            session.getExpiresAt()
                    ),
                    false
            );
        }

        sessionRepository.delete(session);
        return new SessionLookupResult(null, true);
    }

    @Transactional
    public SessionEntity createSession(UserEntity user) {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);

        Instant now = Instant.now();
        Instant expiresAt = now.plus(Duration.ofHours(appProperties.getSession().getTtlHours()));

        SessionEntity session = SessionEntity.builder()
                .token(token)
                .user(user)
                .createdAt(now)
                .expiresAt(expiresAt)
                .build();
        return sessionRepository.save(session);
    }

    @Transactional
    public void revokeSession(String token) {
        if (token != null && !token.isBlank()) {
            sessionRepository.deleteById(token);
        }
    }

    @Transactional
    public void revokeAllUserSessions(Long userId) {
        sessionRepository.deleteAllByUserId(userId);
    }
}
