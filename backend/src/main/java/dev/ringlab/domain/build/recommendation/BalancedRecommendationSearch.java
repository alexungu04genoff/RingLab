package dev.ringlab.domain.build.recommendation;

import dev.ringlab.domain.build.recommendation.RecommendationCandidateOrder.Candidate;
import dev.ringlab.domain.gamedata.BaseStats;
import dev.ringlab.domain.gamedata.RacingType;
import java.math.BigDecimal;
import java.util.*;
import static dev.ringlab.domain.build.recommendation.RecommendationCandidateOrder.IDS;

final class BalancedRecommendationSearch {
  private record Component(UUID id, BaseStats stats) {}

  private record Group(RacingType type, List<List<Component>> slots, List<BaseStats> minimum,
      List<BaseStats> maximum, long[] counts) {
    static Group of(RacingType type, List<List<Component>> slots) {
      // Index i describes all ways to fill slots i to the end of the build.
      int size = slots.size();
      var minimum = new ArrayList<>(Collections.nCopies(size + 1, BaseStats.ZERO));
      var maximum = new ArrayList<>(Collections.nCopies(size + 1, BaseStats.ZERO));
      var counts = new long[size + 1];
      counts[size] = 1;
      for (int i = size - 1; i >= 0; i--) {
        minimum.set(i, BaseStats.sum(List.of(minimum.get(i + 1), bound(slots.get(i), false))));
        maximum.set(i, BaseStats.sum(List.of(maximum.get(i + 1), bound(slots.get(i), true))));
        counts[i] = Math.multiplyExact(counts[i + 1], slots.get(i).size());
      }
      return new Group(type, slots, minimum, maximum, counts);
    }

    private static BaseStats bound(List<Component> values, boolean maximum) {
      var result = new EnumMap<StatPriority, BigDecimal>(StatPriority.class);
      for (var stat : StatPriority.values()) {
        var stream = values.stream().map(c -> stat.value(c.stats()));
        var limit = maximum ? stream.max(BigDecimal::compareTo) : stream.min(BigDecimal::compareTo);
        result.put(stat, limit.orElseThrow());
      }
      return new BaseStats(result.get(StatPriority.SPEED), result.get(StatPriority.ACCELERATION),
          result.get(StatPriority.HANDLING), result.get(StatPriority.POWER), result.get(StatPriority.BOOST));
    }
  }

  private static final class Pass {
    final StatPriority target;
    long count;
    Candidate maximum;

    Pass(StatPriority target) {
      this.target = target;
    }

    void include(Candidate candidate, long combinations) {
      count = Math.addExact(count, combinations);
      if (target != null && (maximum == null
          || target.value(candidate.stats()).compareTo(target.value(maximum.stats())) > 0)) {
        maximum = candidate;
      }
    }
  }

  private final RecommendationCatalog catalog;
  private final RecommendationRequest request;
  private final RecommendationGadgetSearch gadgets;
  private final RecommendationCandidateOrder order;
  private final RecommendationSearchBudget budget;
  private final Set<String> restrictions;
  private final Map<StatPriority, BigDecimal> floors = new EnumMap<>(StatPriority.class);

  BalancedRecommendationSearch(RecommendationCatalog catalog, RecommendationRequest request,
      RecommendationGadgetSearch gadgets, RecommendationCandidateOrder order,
      RecommendationSearchBudget budget, Set<String> restrictions) {
    this.catalog = catalog;
    this.request = request;
    this.gadgets = gadgets;
    this.order = order;
    this.budget = budget;
    this.restrictions = restrictions;
  }

  List<BalancedStage> search(RecommendationCandidates.Choices choices) {
    var groups = groups(choices);
    var remaining = request.activePriorities().iterator();
    var stages = new ArrayList<BalancedStage>();
    var pass = scan(groups, remaining);
    if (pass.count == 0) {
      order.clear();
      return List.of();
    }

    while (pass.target != null) {
      var best = pass.target.value(pass.maximum.stats());
      var loss = request.balanced().maximumLossPercent().get(pass.target);
      var floor = BalancedStage.threshold(best, loss);
      floors.put(pass.target, floor);
      retainSurvivor(pass.maximum);

      // The next pass counts survivors and finds the next maximum in one traversal.
      var survivors = scan(groups, remaining);
      stages.add(new BalancedStage(pass.target, loss, best, floor, pass.count, survivors.count));
      pass = survivors;
    }
    return List.copyOf(stages);
  }

  private void retainSurvivor(Candidate maximum) {
    // The maximum meets its own threshold even if the next pass runs out of time.
    if (order.best() == null || !survives(order.best().stats())) {
      order.clear();
      order.consider(maximum);
    }
  }

  private Pass scan(List<Group> groups, Iterator<StatPriority> remaining) {
    // After the last threshold, compare survivors in their original priority order.
    var target = remaining.hasNext() ? remaining.next() : null;
    var pass = new Pass(target);
    var priorities = target == null ? request.activePriorities() : List.of(target);
    for (var group : groups) {
      var best = bestComponents(group, priorities);
      gadgets.search(group.type(), (selected, adjustments) ->
          visit(group, best, pass, 0, adjustments, new UUID[best.size()], selected));
    }
    return pass;
  }

  private List<Component> bestComponents(Group group, List<StatPriority> priorities) {
    var current = request.current();
    var ids = Arrays.asList(current.racerId(), current.frontPartId(), current.rearPartId(), current.tirePartId());
    var best = new ArrayList<Component>();
    for (int slot = 0; slot < group.slots().size(); slot++) {
      Component chosen = null;
      for (var candidate : group.slots().get(slot)) {
        budget.step();
        if (chosen == null || compare(candidate, chosen, priorities, ids.get(slot)) > 0) chosen = candidate;
      }
      best.add(chosen);
    }
    return best;
  }

  private void visit(Group group, List<Component> best, Pass pass, int slot, BaseStats partial,
      UUID[] ids, List<UUID> selected) {
    budget.step();
    var upper = BaseStats.sum(List.of(partial, group.maximum().get(slot)));
    if (!survives(upper)) return;

    var lower = BaseStats.sum(List.of(partial, group.minimum().get(slot)));
    if (survives(lower)) {
      // With fixed types and gadgets, slot contributions add independently. Count the whole
      // subtree and evaluate only its best completion, keeping current IDs on ties.
      var candidate = complete(best, slot, partial, ids, selected);
      pass.include(candidate, group.counts()[slot]);
      order.consider(candidate);
      return;
    }

    for (var choice : group.slots().get(slot)) {
      ids[slot] = choice.id();
      var total = BaseStats.sum(List.of(partial, choice.stats()));
      visit(group, best, pass, slot + 1, total, ids, selected);
    }
  }

  private static Candidate complete(List<Component> best, int slot, BaseStats total, UUID[] ids, List<UUID> selected) {
    for (int i = slot; i < best.size(); i++) {
      var choice = best.get(i);
      ids[i] = choice.id();
      total = BaseStats.sum(List.of(total, choice.stats()));
    }
    return new Candidate(new BuildSelection(ids[0], ids[1], ids[2], ids[3], selected), total);
  }

  private boolean survives(BaseStats stats) {
    return floors.entrySet().stream().allMatch(e -> e.getKey().value(stats).compareTo(e.getValue()) >= 0);
  }

  private static int compare(Component a, Component b, List<StatPriority> priorities, UUID current) {
    int stats = StatPriority.compare(a.stats(), b.stats(), priorities);
    if (stats != 0) return stats;
    int kept = Boolean.compare(Objects.equals(a.id(), current), Objects.equals(b.id(), current));
    if (kept != 0) return kept;
    return a.id() == null ? 0 : IDS.compare(b.id(), a.id());
  }

  private List<Group> groups(RecommendationCandidates.Choices choices) {
    var front = components(choices.fronts(), catalog.partStats());
    var rear = components(choices.rears(), catalog.partStats());
    var tire = choices.needsTires() ? components(choices.tires(), catalog.partStats())
        : List.of(new Component(null, BaseStats.ZERO));
    var groups = new ArrayList<Group>();
    for (var type : choices.racerTypes()) {
      var racer = components(choices.racerIds(type), catalog.racerStats());
      var slots = List.of(racer, front, rear, tire);
      if (slots.stream().noneMatch(List::isEmpty)) groups.add(Group.of(type, slots));
    }
    return groups;
  }

  private List<Component> components(List<UUID> ids, Map<UUID, BaseStats> stats) {
    var values = new ArrayList<Component>();
    for (var id : ids) {
      budget.step();
      if (StatPriority.complete(stats.get(id))) values.add(new Component(id, stats.get(id)));
      else restrictions.add("Some racers or parts have missing base values for the selected patch and are excluded.");
    }
    return values;
  }
}
