package dev.ringlab.port.out;

import dev.ringlab.domain.gamedata.registry.VerifiedRegistryPublication;
import java.util.Optional;

public interface RegistryPublicationSource {
  Optional<VerifiedRegistryPublication> latest();
}
