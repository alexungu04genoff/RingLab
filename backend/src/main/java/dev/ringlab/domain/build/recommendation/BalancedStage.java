package dev.ringlab.domain.build.recommendation;

import java.math.BigDecimal;

public record BalancedStage(StatPriority stat, BigDecimal lossPercent, BigDecimal best,
    BigDecimal threshold, long candidatesBefore, long candidatesAfter) {
  public static BigDecimal threshold(BigDecimal best, BigDecimal lossPercent) {
    return best.subtract(best.abs().multiply(lossPercent.movePointLeft(2)));
  }
}
