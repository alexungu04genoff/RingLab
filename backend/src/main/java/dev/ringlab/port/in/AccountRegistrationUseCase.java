package dev.ringlab.port.in;

public interface AccountRegistrationUseCase {
  void register(String username, String email, String password);
  void verifyEmail(String token);
  void resendVerification(String email);
}
