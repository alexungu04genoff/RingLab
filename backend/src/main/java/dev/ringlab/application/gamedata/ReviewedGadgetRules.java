package dev.ringlab.application.gamedata;

import dev.ringlab.domain.gamedata.*;
import dev.ringlab.port.out.GadgetRuleRepository;
import jakarta.enterprise.context.ApplicationScoped;
import lombok.RequiredArgsConstructor;

@ApplicationScoped
@RequiredArgsConstructor
public class ReviewedGadgetRules {
  private final GadgetRuleRepository repository;
  private GadgetRuleSnapshot snapshot;

  public synchronized GadgetRuleSnapshot snapshot() {
    if (snapshot == null) {
      snapshot = repository.findByVersion(PassiveGadgetRules.VERSION)
          .orElseThrow(() -> new IllegalStateException("Reviewed gadget rule snapshot is missing; apply the schema migrations"));
    }
    return snapshot;
  }
}
