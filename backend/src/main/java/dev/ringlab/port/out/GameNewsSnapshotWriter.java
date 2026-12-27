package dev.ringlab.port.out;

import dev.ringlab.domain.news.GameNewsItem;
import java.time.Instant;
import java.util.List;

public interface GameNewsSnapshotWriter {
  void save(List<GameNewsItem> items, Instant fetchedAt);
}
