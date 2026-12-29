package com.safeevent.macro.event.service;

import com.safeevent.macro.zone.entity.Zone;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Spreads a number of people across an event's zones, weighted by each zone's
 * capacity and risk level.
 *
 * This is the SAME heuristic the Python AI service uses in Stage 2
 * (4-AI-SERVICE/app.py :: allocate). It is reimplemented here — deliberately —
 * so that starting an event does not depend on the Flask service being up. A
 * live-event action failing because an optional analytics service is offline
 * would be a bad trade.
 *
 * If you change the weights or the rounding rule in one place, change the other:
 * app.py RISK_WEIGHTS / allocate() and this class must agree.
 *
 *   zone_score = max(zone_capacity, 1) x risk_weight(risk_level)
 *   share      = zone_score / sum(zone_scores)
 *   base       = floor(remaining x share)
 *   remainder distributed one at a time, highest score first, ties by lower id
 *
 * sum(result.values()) == total is guaranteed for every input.
 *
 * This is an optimisation heuristic for an academic prototype, not a validated
 * emergency-management standard.
 */
@Component
public class ZoneAllocationPlanner {

    private static final Map<String, Double> RISK_WEIGHTS = Map.of(
            "LOW", 1.0,
            "MEDIUM", 1.5,
            "HIGH", 2.0,
            "CRITICAL", 3.0);

    private static final double DEFAULT_RISK_WEIGHT = 1.0;

    /**
     * @param total          how many people there are to place
     * @param zones          the event's real zones
     * @param minimumPerZone floor applied before the proportional split; use 1
     *                       for staff so no zone is left unstaffed, 0 for
     *                       volunteers, who are supplementary cover
     * @return zone id -> number of people, summing exactly to {@code total}
     */
    public Map<Long, Integer> allocate(int total, List<Zone> zones, int minimumPerZone) {
        Map<Long, Integer> allocation = new LinkedHashMap<>();
        if (zones == null || zones.isEmpty()) {
            return allocation;
        }
        for (Zone zone : zones) {
            allocation.put(zone.getId(), 0);
        }
        if (total <= 0) {
            return allocation;
        }

        Map<Long, Double> scores = new LinkedHashMap<>();
        double scoreSum = 0.0;
        for (Zone zone : zones) {
            int capacity = zone.getCapacity() != null ? zone.getCapacity() : 0;
            String risk = zone.getRiskLevel() != null ? zone.getRiskLevel().trim().toUpperCase() : "LOW";
            double score = Math.max(capacity, 1) * RISK_WEIGHTS.getOrDefault(risk, DEFAULT_RISK_WEIGHT);
            scores.put(zone.getId(), score);
            scoreSum += score;
        }

        List<Zone> priority = new ArrayList<>(zones);
        priority.sort(Comparator
                .comparingDouble((Zone z) -> -scores.get(z.getId()))
                .thenComparing(Zone::getId));

        // Step 1 - guaranteed floor, highest-priority zones first. When there
        // are fewer people than zones the floor simply runs out, which is the
        // correct degradation rather than an error.
        int reserved = 0;
        if (minimumPerZone > 0) {
            for (Zone zone : priority) {
                if (reserved + minimumPerZone > total) {
                    break;
                }
                allocation.put(zone.getId(), minimumPerZone);
                reserved += minimumPerZone;
            }
        }

        // Step 2 - proportional split of what is left.
        int remaining = total - reserved;
        for (Zone zone : zones) {
            double share = scores.get(zone.getId()) / scoreSum;
            allocation.merge(zone.getId(), (int) Math.floor(remaining * share), Integer::sum);
        }

        // Step 3 - hand out the rounding remainder so the totals match exactly.
        int placed = allocation.values().stream().mapToInt(Integer::intValue).sum();
        int index = 0;
        while (placed < total) {
            Long zoneId = priority.get(index % priority.size()).getId();
            allocation.merge(zoneId, 1, Integer::sum);
            placed++;
            index++;
        }

        return allocation;
    }
}
