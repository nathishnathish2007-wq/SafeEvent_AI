package com.safeevent.macro.zone.service;

import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.DuplicateResourceException;
import com.safeevent.macro.exception.ResourceNotFoundException;
import com.safeevent.macro.staff.repository.StaffRepository;
import com.safeevent.macro.volunteer.repository.VolunteerRepository;
import com.safeevent.macro.zone.dto.ZoneRequest;
import com.safeevent.macro.zone.dto.ZoneResponse;
import com.safeevent.macro.zone.dto.ZoneUpdateRequest;
import com.safeevent.macro.zone.entity.Zone;
import com.safeevent.macro.zone.repository.ZoneRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final EventRepository eventRepository;
    private final VolunteerRepository volunteerRepository;
    private final StaffRepository staffRepository;

    public ZoneService(ZoneRepository zoneRepository,
                       EventRepository eventRepository,
                       VolunteerRepository volunteerRepository,
                       StaffRepository staffRepository) {
        this.zoneRepository = zoneRepository;
        this.eventRepository = eventRepository;
        this.volunteerRepository = volunteerRepository;
        this.staffRepository = staffRepository;
    }

    @Transactional(readOnly = true)
    public List<ZoneResponse> getZonesByEventId(Long eventId) {
        requireEvent(eventId);
        return zoneRepository.findByEventId(eventId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ZoneResponse getZoneById(Long id) {
        return mapToResponse(findZone(id));
    }

    @Transactional
    public ZoneResponse createZone(Long eventId, ZoneRequest request) {
        requireEvent(eventId);

        String zoneId = request.getZoneId() != null && !request.getZoneId().isBlank()
                ? request.getZoneId().trim()
                : nextZoneLabel(eventId);

        if (zoneRepository.existsByZoneIdAndEventId(zoneId, eventId)) {
            throw new DuplicateResourceException("Zone '" + zoneId + "' already exists for this event");
        }

        int currentPeople = request.getCurrentPeople() != null ? request.getCurrentPeople() : 0;

        Zone zone = Zone.builder()
                .zoneId(zoneId)
                .name(request.getName())
                .capacity(request.getCapacity())
                .currentPeople(currentPeople)
                .riskLevel(request.getRiskLevel() != null
                        ? request.getRiskLevel()
                        : deriveRiskLevel(currentPeople, request.getCapacity()))
                .eventId(eventId)
                .build();

        return mapToResponse(zoneRepository.save(zone));
    }

    /**
     * Partial update. When occupancy changes but no explicit risk level is
     * supplied, the risk band is recalculated from the new numbers - a live
     * crowd feed should not have to work out the colour itself.
     */
    @Transactional
    public ZoneResponse updateZone(Long id, ZoneUpdateRequest request) {
        Zone zone = findZone(id);

        if (request.getZoneId() != null && !request.getZoneId().isBlank()) {
            zone.setZoneId(request.getZoneId().trim());
        }
        if (request.getName() != null) zone.setName(request.getName());
        if (request.getCapacity() != null) zone.setCapacity(request.getCapacity());
        if (request.getCurrentPeople() != null) zone.setCurrentPeople(request.getCurrentPeople());

        if (request.getRiskLevel() != null) {
            zone.setRiskLevel(request.getRiskLevel());
        } else if (request.getCurrentPeople() != null || request.getCapacity() != null) {
            zone.setRiskLevel(deriveRiskLevel(zone.getCurrentPeople(), zone.getCapacity()));
        }

        return mapToResponse(zoneRepository.save(zone));
    }

    @Transactional
    public void deleteZone(Long id) {
        zoneRepository.delete(findZone(id));
    }

    /**
     * Occupancy-to-risk mapping used across the platform. Thresholds are set so
     * they reproduce the risk levels in the seeded demo data exactly.
     */
    private String deriveRiskLevel(Integer currentPeople, Integer capacity) {
        if (currentPeople == null || capacity == null || capacity <= 0) {
            return "LOW";
        }
        double ratio = (double) currentPeople / capacity;
        if (ratio >= 0.95) return "CRITICAL";
        if (ratio > 0.80) return "HIGH";
        if (ratio >= 0.60) return "MEDIUM";
        return "LOW";
    }

    /** Next unused single-letter label for this event: A, B, C... */
    private String nextZoneLabel(Long eventId) {
        long used = zoneRepository.countByEventId(eventId);
        for (int offset = 0; offset < 26; offset++) {
            String candidate = String.valueOf((char) ('A' + ((used + offset) % 26)));
            if (!zoneRepository.existsByZoneIdAndEventId(candidate, eventId)) {
                return candidate;
            }
        }
        return "Z" + (used + 1);
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private Zone findZone(Long id) {
        return zoneRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found with id: " + id));
    }

    /**
     * Volunteers and staff record their posting as a free-text zone label
     * (e.g. "Zone A"), which is what the roster screens display. Counting by
     * that label gives the real headcount per zone instead of the placeholder
     * zeroes the previous implementation returned.
     */
    private ZoneResponse mapToResponse(Zone zone) {
        String label = zone.getName();
        int volunteers = label == null ? 0
                : (int) volunteerRepository.countByEventIdAndZone(zone.getEventId(), label);
        int staff = label == null ? 0
                : (int) staffRepository.countByEventIdAndZone(zone.getEventId(), label);

        return ZoneResponse.builder()
                .id(zone.getId())
                .zoneId(zone.getZoneId())
                .name(zone.getName())
                .capacity(zone.getCapacity())
                .currentPeople(zone.getCurrentPeople())
                .riskLevel(zone.getRiskLevel())
                .eventId(zone.getEventId())
                .volunteersCount(volunteers)
                .staffCount(staff)
                .build();
    }
}
