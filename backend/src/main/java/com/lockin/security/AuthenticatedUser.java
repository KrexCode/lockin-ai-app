package com.lockin.security;

import java.time.Instant;

public record AuthenticatedUser(
        Long id,
        String fullName,
        String email,
        String sessionToken,
        Instant expiresAt
) {
}
