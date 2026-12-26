package dev.ringlab.application.build;

import dev.ringlab.application.ExternalServiceUnavailableException;
import dev.ringlab.application.ValidationException;
import dev.ringlab.application.collection.CollectionService;
import dev.ringlab.domain.build.recommendation.*;
import dev.ringlab.port.in.BuildRecommendationUseCase;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import lombok.RequiredArgsConstructor;

@ApplicationScoped
@RequiredArgsConstructor
public class BuildRecommendationService implements BuildRecommendationUseCase {
  public static final BuildRecommendationSolver.Budget BUDGET = new BuildRecommendationSolver.Budget(100_000, Duration.ofSeconds(2));
  private final RecommendationCatalogLoader catalog;
  private final CollectionService collection;
  private final Semaphore calculations = new Semaphore(2);

  // Keep the search outside the database transactions that load its inputs.
  @Override
  @Transactional(Transactional.TxType.NOT_SUPPORTED)
  public RecommendationResult recommend(UUID actor, RecommendationRequest request) {
    if (request == null) throw new ValidationException("Recommendation request is required");
    if (!calculations.tryAcquire())
      throw new ExternalServiceUnavailableException("Recommendation capacity is busy. Try again shortly.");
    try {
      var snapshot = catalog.load(request.gameVersionId());
      var exclusions = collection.load(actor);
      return new BuildRecommendationSolver(snapshot, request, BUDGET, exclusions).solve();
    } catch (IllegalArgumentException invalid) {
      throw new ValidationException(invalid.getMessage());
    } finally {
      calculations.release();
    }
  }
}
