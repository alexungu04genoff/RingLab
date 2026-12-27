package dev.ringlab.adapter.out.db.news;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.ringlab.adapter.out.steam.SteamNewsAdapter;
import dev.ringlab.adapter.out.steam.SteamNewsResponse;
import dev.ringlab.application.ExternalServiceUnavailableException;
import dev.ringlab.application.news.GameNewsService;
import dev.ringlab.domain.news.GameNewsItem;
import dev.ringlab.domain.news.NewsSnapshotRead;
import dev.ringlab.port.out.GameNewsRepository;
import io.quarkus.test.TestTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.List;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

@QuarkusTest
class GameNewsSnapshotIntegrationTest {
  @Inject DataSource db;
  @Inject ObjectMapper json;
  @Inject Event<NewsSnapshotRead> reads;

  @Test
  @TestTransaction
  void bothAdaptersSupplyTheSameItemsToTheUnchangedService() {
    var now = Instant.parse("2026-10-01T10:00:00Z");
    var items = List.of(new GameNewsItem("2", "Știri", "https://example.com/2", now),
        new GameNewsItem("1", "News", "https://example.com/1", Instant.EPOCH));
    var fixture = items.stream().map(item -> new SteamNewsResponse.NewsItem(
        item.id(), item.title(), item.url(), item.publishedAt().getEpochSecond())).toList();
    var steam = new SteamNewsAdapter((app, count, length) ->
        new SteamNewsResponse(new SteamNewsResponse.AppNews(fixture)), 9001);
    var snapshot = new GameNewsSnapshotDbAdapter(db, json, reads, 9001);
    snapshot.save(items, now);
    for (GameNewsRepository source : List.<GameNewsRepository>of(steam, snapshot)) {
      assertEquals(items, new GameNewsService(source).latest());
      assertEquals(List.of(items.getFirst()), source.latest(1));
    }
  }

  @Test
  @TestTransaction
  void updatesChangedOrNextDayDataAndRejectsLateResponses() throws Exception {
    var repository = new GameNewsSnapshotDbAdapter(db, json, reads, 9001);
    var now = Instant.parse("2026-10-01T10:00:00Z");
    var items = List.of(new GameNewsItem("2", "News", "https://example.com/2", now));
    repository.save(items, now);
    repository.save(items, now.plusSeconds(60));
    assertEquals(now, timestamp());
    var other = new GameNewsSnapshotDbAdapter(db, json, reads, 9002);
    assertThrows(ExternalServiceUnavailableException.class, () -> other.latest(5));
    var changed = List.of(new GameNewsItem("3", "Update", "https://example.com/3", now));
    repository.save(changed, now.plusSeconds(120));
    repository.save(items, now);
    assertEquals(changed, repository.latest(5));
    repository.save(changed, now.plusSeconds(86400));
    assertEquals(now.plusSeconds(86400), timestamp());
  }

  private Instant timestamp() throws Exception {
    try (var connection = db.getConnection(); var query = connection.createStatement();
        var row = query.executeQuery("SELECT saved_at FROM game_news_snapshot WHERE app_id = 9001")) {
      assertTrue(row.next());
      return row.getTimestamp(1).toInstant();
    }
  }

  @Test
  @TestTransaction
  void rejectsUnsafeStoredLinks() throws Exception {
    try (var connection = db.getConnection(); var query = connection.createStatement()) {
      query.executeUpdate("""
          INSERT INTO game_news_snapshot VALUES (9003, now(),
            '[{"id":"1","title":"Test","url":"javascript:alert(1)","publishedAt":"2026-10-01T10:00:00Z"}]')
          """);
    }
    var repository = new GameNewsSnapshotDbAdapter(db, json, reads, 9003);
    assertThrows(ExternalServiceUnavailableException.class, () -> repository.latest(5));
  }
}
