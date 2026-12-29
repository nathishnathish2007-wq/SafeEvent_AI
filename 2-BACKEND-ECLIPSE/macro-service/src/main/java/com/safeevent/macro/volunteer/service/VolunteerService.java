package com.safeevent.macro.volunteer.service;

import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.BadRequestException;
import com.safeevent.macro.exception.ResourceNotFoundException;
import com.safeevent.macro.staff.entity.Staff;
import com.safeevent.macro.staff.repository.StaffRepository;
import com.safeevent.macro.volunteer.dto.VolunteerAssignmentRequest;
import com.safeevent.macro.volunteer.dto.VolunteerRequest;
import com.safeevent.macro.volunteer.dto.VolunteerResponse;
import com.safeevent.macro.volunteer.dto.VolunteerUpdateRequest;
import com.safeevent.macro.volunteer.entity.Volunteer;
import com.safeevent.macro.volunteer.repository.VolunteerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class VolunteerService {

    private final VolunteerRepository volunteerRepository;
    private final com.safeevent.macro.zone.repository.ZoneRepository zoneRepository;
    private final com.safeevent.macro.event.service.ZoneAllocationPlanner zoneAllocationPlanner;
    private final EventRepository eventRepository;
    private final StaffRepository staffRepository;
    private final com.safeevent.macro.security.CurrentUser currentUser;

    public VolunteerService(VolunteerRepository volunteerRepository, com.safeevent.macro.zone.repository.ZoneRepository zoneRepository, com.safeevent.macro.event.service.ZoneAllocationPlanner zoneAllocationPlanner,
                            EventRepository eventRepository,
                            StaffRepository staffRepository, com.safeevent.macro.security.CurrentUser currentUser) {
        this.volunteerRepository = volunteerRepository;
        this.zoneRepository = zoneRepository;
        this.zoneAllocationPlanner = zoneAllocationPlanner;
        this.eventRepository = eventRepository;
        this.staffRepository = staffRepository;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public List<VolunteerResponse> getVolunteersByEventId(Long eventId) {
        requireEvent(eventId);
        com.safeevent.macro.event.entity.Event event = eventRepository.findById(eventId).orElseThrow(() -> new ResourceNotFoundException("Event not found"));
        String role = currentUser.require().role();
        if ("ORGANIZER".equals(role)) {
            if (!event.getCreatedBy().equals(currentUser.userId())) {
                throw new com.safeevent.macro.exception.UnauthorizedException("You are not authorized for this event");
            }
        }
        return mapAll(volunteerRepository.findByEventId(eventId));
    }
    public VolunteerResponse getVolunteerById(Long id) {
        Volunteer volunteer = findVolunteer(id);
        return mapToResponse(volunteer, staffNameOf(volunteer.getAssignedStaffId()));
    }

    @Transactional
    public VolunteerResponse createVolunteer(Long eventId, VolunteerRequest request) {
        requireEvent(eventId);

        Volunteer volunteer = Volunteer.builder()
                .volunteerId(nextVolunteerId())
                .name(request.getName())
                .email(request.getEmail())
                .phone(request.getPhone())
                .role(request.getRole())
                .zone(request.getZone())
                .shift(request.getShift())
                .attendance(request.getAttendance())
                .status(request.getStatus())
                .eventId(eventId)
                .build();

        Volunteer saved = volunteerRepository.save(volunteer);
        return mapToResponse(saved, null);
    }

    @Transactional
    public VolunteerResponse joinEvent(String eventIdString) {
        com.safeevent.macro.event.entity.Event event = eventRepository.findByEventId(eventIdString)
                .orElseThrow(() -> new ResourceNotFoundException("Invalid Event ID"));
        
        if (!"Active".equalsIgnoreCase(event.getStatus())) {
            throw new BadRequestException("This event is not accepting volunteers.");
        }

        long currentCount = volunteerRepository.countByEventId(event.getId());
        int required = event.getVolunteersRequired() != null ? event.getVolunteersRequired() : 0;
        if (currentCount >= required) {
            throw new BadRequestException("Volunteer capacity reached for this event.");
        }

        int next = (int) currentCount + 1;
        String tempId = String.format("VOL-%03d", next);
        while (volunteerRepository.existsByVolunteerIdAndEventId(tempId, event.getId())) {
            next++;
            tempId = String.format("VOL-%03d", next);
        }

        String assignedZone = null;
        java.util.List<com.safeevent.macro.zone.entity.Zone> zones = zoneRepository.findByEventId(event.getId());
        if (!zones.isEmpty()) {
            java.util.Map<Long, Integer> target = zoneAllocationPlanner.allocate(required, zones, 0);
            java.util.Map<Long, Long> actual = volunteerRepository.findByEventId(event.getId()).stream()
                    .filter(v -> v.getZone() != null)
                    .collect(java.util.stream.Collectors.groupingBy(
                        v -> zones.stream().filter(z -> z.getName().equals(v.getZone())).map(com.safeevent.macro.zone.entity.Zone::getId).findFirst().orElse(-1L), 
                        java.util.stream.Collectors.counting()));
            
            Long bestZoneId = null;
            long maxDeficit = Long.MIN_VALUE;
            for (com.safeevent.macro.zone.entity.Zone z : zones) {
                long deficit = target.getOrDefault(z.getId(), 0) - actual.getOrDefault(z.getId(), 0L);
                if (deficit > maxDeficit) {
                    maxDeficit = deficit;
                    bestZoneId = z.getId();
                }
            }
            if (bestZoneId != null) {
                Long finalBestZoneId = bestZoneId;
                assignedZone = zones.stream().filter(z -> z.getId().equals(finalBestZoneId)).map(com.safeevent.macro.zone.entity.Zone::getName).findFirst().orElse(null);
            }
        }

        String shift = (event.getStartTime() != null ? event.getStartTime() : "08:00") + "-" + (event.getEndTime() != null ? event.getEndTime() : "16:00");
        String sessionId = java.util.UUID.randomUUID().toString();

        Volunteer volunteer = Volunteer.builder()
                .volunteerId(tempId)
                .eventId(event.getId())
                .userId(currentUser.userId())
                .name("Volunteer " + Integer.parseInt(tempId.replace("VOL-", "")))
                .email(currentUser.email())
                .role("Volunteer")
                .status("Active")
                .attendance("Present")
                .shift(shift)
                .zone(assignedZone)
                .sessionDeviceId(sessionId)
                .build();
        
        Volunteer saved = volunteerRepository.save(volunteer);
        return mapToResponse(saved, null);
    }

    public VolunteerResponse getMyVolunteer(String sessionDeviceId) {
        Long userId = currentUser.userId();
        Volunteer volunteer = volunteerRepository.findBySessionDeviceIdAndUserId(sessionDeviceId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Volunteer session not found or expired"));
        return mapToResponse(volunteer, null);
    }

    /**
     * Partial update - null fields are left alone. This is what lets the roster
     * screen send just { status } when an organiser flips the duty toggle.
     */
    @Transactional
    public VolunteerResponse updateVolunteer(Long id, VolunteerUpdateRequest request) {
        Volunteer volunteer = findVolunteer(id);

        if (request.getName() != null) volunteer.setName(request.getName());
        if (request.getEmail() != null) volunteer.setEmail(request.getEmail());
        if (request.getPhone() != null) volunteer.setPhone(request.getPhone());
        if (request.getRole() != null) volunteer.setRole(request.getRole());
        if (request.getZone() != null) volunteer.setZone(request.getZone());
        if (request.getShift() != null) volunteer.setShift(request.getShift());
        if (request.getAttendance() != null) volunteer.setAttendance(request.getAttendance());
        if (request.getStatus() != null) volunteer.setStatus(request.getStatus());
        if (request.getAssignedStaffId() != null) {
            volunteer.setAssignedStaffId(requireStaff(request.getAssignedStaffId()).getId());
        }

        Volunteer saved = volunteerRepository.save(volunteer);
        return mapToResponse(saved, staffNameOf(saved.getAssignedStaffId()));
    }

    @Transactional
    public void deleteVolunteer(Long id) {
        volunteerRepository.delete(findVolunteer(id));
    }

    /**
     * Posts a volunteer to a zone, optionally moving them to another event,
     * setting their supervising staff member and changing their shift.
     *
     * This is the operation behind the organiser's "Assign Volunteer" form, and
     * it writes to real columns - volunteers.event_id, volunteers.zone,
     * volunteers.assigned_staff_id, volunteers.shift - so the assignment
     * survives a page refresh and a server restart.
     */
    @Transactional
    public VolunteerResponse assignVolunteer(Long id, VolunteerAssignmentRequest request) {
        Volunteer volunteer = findVolunteer(id);

        if (request.getEventId() != null) {
            requireEvent(request.getEventId());
            volunteer.setEventId(request.getEventId());
        }

        volunteer.setZone(request.getZone());

        if (request.getShift() != null && !request.getShift().isBlank()) {
            volunteer.setShift(request.getShift());
        }

        Staff supervisor = null;
        if (request.getAssignedStaffId() != null) {
            supervisor = requireStaff(request.getAssignedStaffId());
            // A volunteer and their supervisor must be working the same event,
            // otherwise the roster shows a chain of command that cannot exist.
            if (supervisor.getEventId() != null
                    && volunteer.getEventId() != null
                    && !Objects.equals(supervisor.getEventId(), volunteer.getEventId())) {
                throw new BadRequestException(
                        "That staff member is assigned to a different event.");
            }
            volunteer.setAssignedStaffId(supervisor.getId());
        }

        Volunteer saved = volunteerRepository.save(volunteer);
        return mapToResponse(saved, supervisor != null
                ? supervisor.getName()
                : staffNameOf(saved.getAssignedStaffId()));
    }

    /**
     * Next VOL-nnn. Numbered across the whole table rather than per event,
     * because volunteer_id carries a UNIQUE constraint in the schema - the old
     * per-event counter produced a duplicate as soon as a second event added
     * its first volunteer.
     */
    private String nextVolunteerId() {
        long total = volunteerRepository.count();
        int next = (int) total + 1;
        String candidate = String.format("VOL-%03d", next);
        while (volunteerRepository.existsByVolunteerId(candidate)) {
            next++;
            candidate = String.format("VOL-%03d", next);
        }
        return candidate;
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private Staff requireStaff(Long staffId) {
        return staffRepository.findById(staffId)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + staffId));
    }

    private Volunteer findVolunteer(Long id) {
        return volunteerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Volunteer not found with id: " + id));
    }

    private String staffNameOf(Long staffId) {
        if (staffId == null) {
            return null;
        }
        return staffRepository.findById(staffId).map(Staff::getName).orElse(null);
    }

    /** Resolves every supervisor name in one query rather than one per row. */
    private List<VolunteerResponse> mapAll(List<Volunteer> volunteers) {
        List<Long> staffIds = volunteers.stream()
                .map(Volunteer::getAssignedStaffId)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());

        Map<Long, String> staffNames = staffIds.isEmpty()
                ? Collections.emptyMap()
                : staffRepository.findAllById(staffIds).stream()
                        .collect(Collectors.toMap(Staff::getId, Staff::getName, (a, b) -> a));

        return volunteers.stream()
                .map(volunteer -> mapToResponse(volunteer, staffNames.get(volunteer.getAssignedStaffId())))
                .collect(Collectors.toList());
    }

    private VolunteerResponse mapToResponse(Volunteer volunteer, String assignedStaffName) {
        boolean assigned = volunteer.getEventId() != null
                && volunteer.getZone() != null
                && !volunteer.getZone().isBlank();

        return VolunteerResponse.builder()
                .id(volunteer.getId())
                .volunteerId(volunteer.getVolunteerId())
                .name(volunteer.getName())
                .email(volunteer.getEmail())
                .phone(volunteer.getPhone())
                .role(volunteer.getRole())
                .zone(volunteer.getZone())
                .shift(volunteer.getShift())
                .attendance(volunteer.getAttendance())
                .status(volunteer.getStatus())
                .eventId(volunteer.getEventId())
                .userId(volunteer.getUserId())
                .assignedStaffId(volunteer.getAssignedStaffId())
                .assignedStaffName(assignedStaffName)
                .sessionDeviceId(volunteer.getSessionDeviceId())

                .assigned(assigned)
                .build();
    }
}
