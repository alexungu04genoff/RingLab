package dev.ringlab.port.in;

import dev.ringlab.domain.auth.User;
import java.util.UUID;

public interface AuthUseCase {
  User login(String username, String password);
  User current(UUID id);
  void validateSession(UUID userId, String authVersion);
}
