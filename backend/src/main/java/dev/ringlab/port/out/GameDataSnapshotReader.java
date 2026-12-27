package dev.ringlab.port.out;

import dev.ringlab.domain.gamedata.importing.GameDataSet;

public interface GameDataSnapshotReader {
  GameDataSet read();
}
