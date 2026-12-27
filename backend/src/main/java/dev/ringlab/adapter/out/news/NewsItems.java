package dev.ringlab.adapter.out.news;

import dev.ringlab.domain.news.GameNewsItem;
import java.net.URI;

public final class NewsItems {
  private NewsItems() {}

  public static GameNewsItem validate(GameNewsItem item) {
    if (item == null || item.id() == null || item.id().isBlank() || item.title() == null
        || item.title().isBlank() || item.publishedAt() == null || item.url() == null)
      throw new IllegalArgumentException("Incomplete news item");
    var link = URI.create(item.url());
    if (link.getHost() == null || !("https".equalsIgnoreCase(link.getScheme())
        || "http".equalsIgnoreCase(link.getScheme())))
      throw new IllegalArgumentException("Invalid news URL");
    return item;
  }
}
