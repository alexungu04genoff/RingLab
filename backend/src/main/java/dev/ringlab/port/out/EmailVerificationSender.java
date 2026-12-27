package dev.ringlab.port.out;

public interface EmailVerificationSender {
  void sendVerification(String email, String verificationUrl);
}
