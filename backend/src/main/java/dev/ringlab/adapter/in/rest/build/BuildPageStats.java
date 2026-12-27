package dev.ringlab.adapter.in.rest.build;

import dev.ringlab.adapter.in.rest.gamedata.response.BuildStatsResponse;
import dev.ringlab.domain.build.Build;
import dev.ringlab.port.in.PassiveStatsUseCase;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.extern.jbosslog.JBossLog;

@JBossLog
record BuildPageStats(Map<UUID, BuildStatsResponse> byBuildId, String error) {
  static final BuildPageStats OMITTED = new BuildPageStats(null, null);

  static BuildPageStats load(PassiveStatsUseCase stats, List<Build> builds) {
    try {
      var responses = new HashMap<UUID, BuildStatsResponse>();
      stats.buildPage(builds).forEach((id, value) -> responses.put(id, BuildStatsResponse.withPassive(value)));
      return new BuildPageStats(Map.copyOf(responses), null);
    } catch (RuntimeException failure) {
      log.warn("Could not load optional build-page stats", failure);
      return new BuildPageStats(null, "Could not load base stats. Please try again.");
    }
  }
}
