package dev.ringlab.adapter.in.scheduler;

import dev.ringlab.application.ExternalServiceUnavailableException;
import dev.ringlab.port.in.GameNewsUseCase;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import lombok.RequiredArgsConstructor;

@ApplicationScoped
@RequiredArgsConstructor
public class NewsRefreshJob {
  private final GameNewsUseCase news;

  @Scheduled(every = "24h", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void refresh() {
    try {
      news.latest();
    } catch (ExternalServiceUnavailableException unavailable) {
      // Neither source is available. The next refresh will try again.
    }
  }
}
