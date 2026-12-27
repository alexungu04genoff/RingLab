package dev.ringlab.adapter.in.rest.build;

import dev.ringlab.adapter.in.rest.auth.CurrentUser;
import dev.ringlab.adapter.in.rest.build.response.BuildResponse;
import dev.ringlab.adapter.in.rest.gamedata.response.BuildStatsResponse;
import dev.ringlab.domain.build.Build;
import dev.ringlab.port.in.PassiveStatsUseCase;
import dev.ringlab.port.in.SavedBuildUseCase;
import dev.ringlab.port.in.VoteUseCase;
import jakarta.annotation.security.RolesAllowed;
import jakarta.validation.constraints.*;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.*;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;

@Path("/api/saved-builds")
@RolesAllowed("user")
@Produces(MediaType.APPLICATION_JSON)
@RequiredArgsConstructor
public class SavedBuildRestResource {
  private final SavedBuildUseCase saved;
  private final CurrentUser actor;
  private final BuildResponseAssembler responses;
  private final PassiveStatsUseCase stats;
  private final VoteUseCase votes;
  public record SavedItem(BuildResponse build, Instant savedAt) {}
  public record SavedPage(List<SavedItem> items, long total, int page, int size,
      Map<UUID, BuildStatsResponse> statsByBuildId, String statsError) {}
  public record SavedStatus(Set<UUID> savedIds) {}
  public record SavedResult(UUID buildId, Instant savedAt) {}

  private Response privateResponse(Object value) {
    return Response.ok(value).header("Cache-Control", "private, no-store").header("Vary", "Authorization").build();
  }

  @GET
  public Response list(@QueryParam("search") @Size(max = 120) String search,
      @QueryParam("gameVersionId") UUID version,
      @QueryParam("mapId") UUID mapId,
      @QueryParam("includeAllMaps") @DefaultValue("true") @Pattern(regexp = "true|false") String includeAllMaps,
      @QueryParam("page") @DefaultValue("0") @Min(0) @Max(100000) int page,
      @QueryParam("size") @DefaultValue("12") @Min(1) @Max(50) int size) {
    var result = saved.list(actor.id(), search, version, mapId, Boolean.parseBoolean(includeAllMaps), page, size);
    var builds = result.items().stream().map(SavedBuildUseCase.Item::build).toList();
    var assembled = builds.isEmpty() ? List.<BuildResponse>of()
        : responses.assembleAll(builds, votes.summaries(builds.stream().map(Build::id).toList()));
    var savedAt = result.items().stream()
        .collect(Collectors.toMap(item -> item.build().id(), SavedBuildUseCase.Item::savedAt));
    var items = assembled.stream().map(build -> new SavedItem(build, savedAt.get(build.id()))).toList();
    var pageStats = BuildPageStats.load(stats, builds);
    return privateResponse(new SavedPage(items, result.total(), page, size, pageStats.byBuildId(), pageStats.error()));
  }

  @GET @Path("status")
  public Response status(@QueryParam("buildId") Set<UUID> ids) {
    if (ids.size() > 50) throw new BadRequestException("At most 50 distinct build IDs are allowed.");
    return privateResponse(new SavedStatus(saved.status(actor.id(), ids)));
  }

  @PUT @Path("{id}")
  public Response save(@PathParam("id") UUID id) { return privateResponse(new SavedResult(id, saved.save(actor.id(), id))); }

  @DELETE @Path("{id}")
  public Response remove(@PathParam("id") UUID id) {
    saved.remove(actor.id(), id);
    return Response.noContent().header("Cache-Control", "private, no-store").build();
  }
}
