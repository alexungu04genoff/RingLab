package dev.ringlab.port.out;

import dev.ringlab.domain.auth.User;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository {
  Optional<User> byId(UUID id);

  Optional<User> byUsername(String username);

  Optional<User> byEmail(String email);

  boolean exists(String username, String email);

  void create(User user);

  void markEmailVerified(UUID userId, java.time.Instant verifiedAt);
}
