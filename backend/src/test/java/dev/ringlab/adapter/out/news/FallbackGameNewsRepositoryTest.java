package dev.ringlab.adapter.out.news;

import dev.ringlab.application.ExternalServiceUnavailableException;
import dev.ringlab.domain.news.GameNewsItem;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class FallbackGameNewsRepositoryTest {
  private final List<GameNewsItem> live = List.of(new GameNewsItem("1", "New", "https://example.com/1", Instant.EPOCH));
  private final List<GameNewsItem> saved = List.of(new GameNewsItem("2", "Old", "https://example.com/2", Instant.EPOCH));

  @Test
  void switchesOnlyOnUnavailabilityAndNeverResavesTheBackup() {
    var calls = new ArrayList<String>();
    var source = new FallbackGameNewsRepository(count -> {
      calls.add("primary");
      if (calls.size() == 1) throw new ExternalServiceUnavailableException("News unavailable");
      return live;
    }, count -> {
      assertEquals(3, count);
      calls.add("backup");
      return saved;
    }, (items, time) -> {
      assertEquals(live, items);
      assertNotNull(time);
      calls.add("save");
    });
    assertEquals(saved, source.latest(3));
    assertEquals(live, source.latest(3));
    assertEquals(List.of("primary", "backup", "primary", "save"), calls);
  }

  @Test
  void emptyLiveDataDoesNotEraseTheCopyAndUnexpectedErrorsPropagate() {
    var source = new FallbackGameNewsRepository(count -> {
      if (count == 1) return List.of();
      throw new IllegalStateException();
    }, count -> fail("Unexpected fallback"), (items, time) -> fail("Unexpected write"));
    assertTrue(source.latest(1).isEmpty());
    assertThrows(IllegalStateException.class, () -> source.latest(2));
  }
}
