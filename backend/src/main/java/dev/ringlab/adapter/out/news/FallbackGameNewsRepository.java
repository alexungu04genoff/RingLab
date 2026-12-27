package dev.ringlab.adapter.out.news;

import dev.ringlab.application.ExternalServiceUnavailableException;
import dev.ringlab.domain.news.GameNewsItem;
import dev.ringlab.port.out.GameNewsRepository;
import dev.ringlab.port.out.GameNewsSnapshotWriter;
import io.smallrye.common.annotation.Identifier;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.List;

@ApplicationScoped
public class FallbackGameNewsRepository implements GameNewsRepository {
  private final GameNewsRepository primary;
  private final GameNewsRepository backup;
  private final GameNewsSnapshotWriter writer;

  @Inject
  public FallbackGameNewsRepository(@Identifier("steam") GameNewsRepository primary,
      @Identifier("snapshot") GameNewsRepository backup,
      @Identifier("snapshot") GameNewsSnapshotWriter writer) {
    this.primary = primary;
    this.backup = backup;
    this.writer = writer;
  }

  @Override
  public List<GameNewsItem> latest(int count) {
    var startedAt = Instant.now();
    List<GameNewsItem> items;
    try {
      items = primary.latest(count);
    } catch (ExternalServiceUnavailableException unavailable) {
      return backup.latest(count);
    }
    if (!items.isEmpty()) writer.save(items, startedAt);
    return items;
  }
}
