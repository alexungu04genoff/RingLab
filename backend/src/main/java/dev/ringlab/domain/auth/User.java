package dev.ringlab.domain.auth;

import java.time.Instant;
import java.util.UUID;

public record User(
    UUID id,
    String username,
    String email,
    String passwordHash,
    Instant emailVerifiedAt,
    Instant createdAt,
    int authVersion) {
  public User(UUID id, String username, String email, String passwordHash, Instant emailVerifiedAt, Instant createdAt) {
    this(id, username, email, passwordHash, emailVerifiedAt, createdAt, 0);
  }
  public User(UUID id, String username, String email, String passwordHash, Instant createdAt) {
    this(id, username, email, passwordHash, createdAt, createdAt);
  }
}
