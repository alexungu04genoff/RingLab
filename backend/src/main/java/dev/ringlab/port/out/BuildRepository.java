package dev.ringlab.port.out;

import dev.ringlab.domain.build.Build;
import dev.ringlab.domain.build.BuildVisibility;
import dev.ringlab.domain.build.ranking.BuildRanking;
import java.util.*;

public interface BuildRepository {
  record Filter(
      String search,
      UUID racerId,
      UUID machineId,
      UUID authorId,
      UUID gameVersionId,
      Set<UUID> excludedIds,
      UUID mapId,
      boolean includeAllMaps,
      UUID ownerId,
      BuildVisibility visibility) {
    public Filter(String search, UUID racerId, UUID machineId, UUID authorId, UUID gameVersionId,
        Set<UUID> excludedIds, UUID mapId, boolean includeAllMaps) {
      this(search, racerId, machineId, authorId, gameVersionId, excludedIds, mapId, includeAllMaps,
          null, BuildVisibility.PUBLIC);
    }
    public Filter(String search, UUID racerId, UUID machineId, UUID authorId, UUID gameVersionId) {
      this(search, racerId, machineId, authorId, gameVersionId, Set.of(), null, true);
    }

    public Filter(String search, UUID racerId, UUID machineId, UUID authorId, UUID gameVersionId,
        Set<UUID> excludedIds) {
      this(search, racerId, machineId, authorId, gameVersionId, excludedIds, null, true);
    }

    public Filter {
      excludedIds = excludedIds == null ? Set.of() : Set.copyOf(excludedIds);
      if (ownerId == null) visibility = BuildVisibility.PUBLIC;
    }
  }

  Optional<Build> find(UUID id);

  Optional<Build> findForUpdate(UUID id);

  List<BuildRanking.Candidate> searchCandidates(Filter filter);

  List<Build> findAll(Collection<UUID> ids);

  void save(Build build);

  void delete(UUID id);
}
