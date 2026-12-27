package dev.ringlab.domain.auth;

import java.time.Instant;
import java.util.UUID;

public record EmailVerificationToken(UUID userId, String tokenHash, Instant expiresAt, Instant createdAt) {}
