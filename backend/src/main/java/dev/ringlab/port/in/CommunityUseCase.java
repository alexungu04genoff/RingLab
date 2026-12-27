package dev.ringlab.port.in;

import dev.ringlab.domain.gamedata.PassiveStatsResult;

public interface CommunityUseCase {
  CommunitySnapshot get();

  PassiveStatsResult passiveStats(CommunitySnapshot.Entry entry);
}
