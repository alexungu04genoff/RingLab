package dev.ringlab.adapter.in.rest.news;

import dev.ringlab.adapter.in.rest.news.response.GameNewsResponse;
import dev.ringlab.port.in.GameNewsUseCase;
import dev.ringlab.domain.news.NewsSnapshotRead;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.RequestScoped;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.event.Reception;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import java.util.List;
import lombok.RequiredArgsConstructor;

@Path("/api/news")
@RequestScoped
@Produces(MediaType.APPLICATION_JSON)
@RequiredArgsConstructor
public class NewsRestResource {
  private final GameNewsUseCase news;

  void markSavedCopy(@Observes(notifyObserver = Reception.IF_EXISTS) NewsSnapshotRead read,
      RoutingContext request) {
    request.response().putHeader("X-News-Saved-At", read.savedAt().toString());
  }

  @GET
  public List<GameNewsResponse> latest() {
    return news.latest().stream().map(GameNewsResponse::from).toList();
  }
}
