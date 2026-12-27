package dev.ringlab.port.out;

import dev.ringlab.domain.gamedata.importing.GameDataImportPlan;
import dev.ringlab.domain.gamedata.importing.GameDataSet;
import java.util.function.Function;

public interface GameDataImportRepository {
  GameDataSet read();

  GameDataImportPlan apply(Function<GameDataSet, GameDataImportPlan> prepare);
}
