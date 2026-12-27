package dev.ringlab.adapter.out.db.news;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.ringlab.adapter.out.news.NewsItems;
import dev.ringlab.application.ExternalServiceUnavailableException;
import dev.ringlab.domain.news.GameNewsItem;
import dev.ringlab.domain.news.NewsSnapshotRead;
import dev.ringlab.port.out.GameNewsRepository;
import dev.ringlab.port.out.GameNewsSnapshotWriter;
import io.smallrye.common.annotation.Identifier;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Event;
import jakarta.inject.Inject;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import javax.sql.DataSource;
import lombok.extern.jbosslog.JBossLog;
import org.eclipse.microprofile.config.inject.ConfigProperty;

@ApplicationScoped
@Identifier("snapshot")
@JBossLog
public class GameNewsSnapshotDbAdapter implements GameNewsRepository, GameNewsSnapshotWriter {
  private static final TypeReference<List<GameNewsItem>> ITEMS = new TypeReference<>() {};
  private final DataSource db;
  private final ObjectMapper json;
  private final int appId;
  private final Event<NewsSnapshotRead> reads;

  @Inject
  public GameNewsSnapshotDbAdapter(DataSource db, ObjectMapper json, Event<NewsSnapshotRead> reads,
      @ConfigProperty(name = "steam.app-id") int appId) {
    this.db = db;
    this.json = json;
    this.appId = appId;
    this.reads = reads;
  }

  @Override
  public List<GameNewsItem> latest(int count) {
    try (var connection = db.getConnection();
        var query = connection.prepareStatement("SELECT items, saved_at FROM game_news_snapshot WHERE app_id = ?")) {
      query.setInt(1, appId);
      try (var row = query.executeQuery()) {
        if (!row.next()) throw new ExternalServiceUnavailableException("News unavailable");
        var items = json.readValue(row.getString("items"), ITEMS).stream()
            .limit(count).map(NewsItems::validate).toList();
        reads.fire(new NewsSnapshotRead(row.getTimestamp("saved_at").toInstant()));
        return items;
      }
    } catch (SQLException | JsonProcessingException | IllegalArgumentException e) {
      log.warnf("News snapshot unavailable (%s)", e.getClass().getSimpleName());
      throw new ExternalServiceUnavailableException("News unavailable");
    }
  }

  @Override
  public void save(List<GameNewsItem> items, Instant fetchedAt) {
    String sql = """
        INSERT INTO game_news_snapshot AS old (app_id, saved_at, items) VALUES (?, ?, CAST(? AS jsonb))
        ON CONFLICT (app_id) DO UPDATE SET saved_at = EXCLUDED.saved_at, items = EXCLUDED.items
        WHERE old.saved_at < EXCLUDED.saved_at
          AND (old.items <> EXCLUDED.items OR old.saved_at < date_trunc('day', EXCLUDED.saved_at, 'UTC'))
        """;
    try (var connection = db.getConnection(); var query = connection.prepareStatement(sql)) {
      query.setInt(1, appId);
      query.setTimestamp(2, Timestamp.from(fetchedAt));
      query.setString(3, json.writeValueAsString(items));
      query.executeUpdate();
    } catch (SQLException | JsonProcessingException e) {
      log.warnf("News snapshot not saved (%s)", e.getClass().getSimpleName());
    }
  }
}
