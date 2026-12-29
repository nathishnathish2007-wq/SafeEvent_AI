package com.safeevent.macro.event.service;

import com.safeevent.macro.event.dto.*;
import com.safeevent.macro.event.entity.Event;
import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.BadRequestException;
import com.safeevent.macro.exception.ResourceNotFoundException;
import com.safeevent.macro.staff.entity.Staff;
import com.safeevent.macro.staff.repository.StaffRepository;
import com.safeevent.macro.userref.UserDirectory;
import com.safeevent.macro.volunteer.entity.Volunteer;
import com.safeevent.macro.volunteer.repository.VolunteerRepository;
import com.safeevent.macro.zone.entity.Zone;
import com.safeevent.macro.zone.repository.ZoneRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Event business logic, including the AI attendance prediction model.
 */
@Service
public class EventService {

    /**
     * Fraction of capacity used for the INITIAL staffing estimate at event
     * creation, before any prediction has been run.
     *
     * The AI service applies the SAME 7% / 3% split to predicted attendance
     * (STAFF_RATIO / VOLUNTEER_RATIO in 4-AI-SERVICE/app.py), so the estimate
     * shown before a prediction and the figure shown after it are on the same
     * scale. Staff deliberately outnumber volunteers roughly 2.3:1: paid staff
     * are trained, carry authority and reliably turn up, whereas volunteers are
     * supplementary cover whose attendance is not guaranteed.
     */
    private static final double STAFF_RATIO = 0.07;

    /** Fraction of capacity used for the initial volunteer estimate. See STAFF_RATIO. */
    private static final double VOLUNTEER_RATIO = 0.03;

    /**
     * Lifecycle states, in the Title Case the rest of SafeEvent already uses:
     * events.status defaults to 'Planning' in schema.sql, StatusPill in App.jsx
     * keys its colours off "Planning"/"Active"/"Completed", and the home
     * dashboards filter on e.status === 'Active'. Writing these uppercase would
     * silently break all three, so status comparisons below are
     * case-INSENSITIVE on input and always Title Case on write.
     */
    private static final String STATUS_PLANNING = "Planning";
    private static final String STATUS_ACTIVE = "Active";
    private static final String STATUS_COMPLETED = "Completed";

    private final EventRepository eventRepository;
    private final UserDirectory userDirectory;
    private final ZoneRepository zoneRepository;
    private final AiPredictionClient aiPredictionClient;
    private final StaffRepository staffRepository;
    private final VolunteerRepository volunteerRepository;
    private final ZoneAllocationPlanner zoneAllocationPlanner;

    public EventService(EventRepository eventRepository,
                        UserDirectory userDirectory,
                        ZoneRepository zoneRepository,
                        AiPredictionClient aiPredictionClient,
                        StaffRepository staffRepository,
                        VolunteerRepository volunteerRepository,
                        ZoneAllocationPlanner zoneAllocationPlanner) {
        this.eventRepository = eventRepository;
        this.userDirectory = userDirectory;
        this.zoneRepository = zoneRepository;
        this.aiPredictionClient = aiPredictionClient;
        this.staffRepository = staffRepository;
        this.volunteerRepository = volunteerRepository;
        this.zoneAllocationPlanner = zoneAllocationPlanner;
    }

    @Transactional(readOnly = true)
    public List<EventResponse> getAllEvents() {
        List<Event> events = eventRepository.findAll();
        Map<Long, String> names = userDirectory.namesFor(events, Event::getCreatedBy);
        return events.stream()
                .map(event -> mapToResponse(event, names.get(event.getCreatedBy())))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public EventResponse getEventById(Long id) {
        Event event = findEvent(id);
        return mapToResponse(event, userDirectory.nameOf(event.getCreatedBy()));
    }

    @Transactional(readOnly = true)
    public EventResponse getEventByEventId(String eventId) {
        Event event = eventRepository.findByEventId(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with eventId: " + eventId));
        return mapToResponse(event, userDirectory.nameOf(event.getCreatedBy()));
    }

    @Transactional(readOnly = true)
    public List<EventResponse> getEventsByUser(Long userId) {
        List<Event> events = eventRepository.findByCreatedBy(userId);
        String name = userDirectory.nameOf(userId);
        return events.stream()
                .map(event -> mapToResponse(event, name))
                .collect(Collectors.toList());
    }

    /**
     * Creates an event owned by the calling organiser.
     *
     * @param creatorUserId users.id taken from the JWT, written straight to
     *                      events.created_by so the existing foreign key holds.
     */
    @Transactional
    public EventResponse createEvent(EventRequest request, Long creatorUserId, String creatorName) {
        if (request.getEntryGates() != null && request.getExitGates() != null
                && request.getEntryGates() == 0 && request.getExitGates() == 0
                && request.getCapacity() != null && request.getCapacity() > 0) {
            throw new BadRequestException("An event with attendees must have at least one entry or exit gate");
        }

        int capacity = request.getCapacity() != null ? request.getCapacity() : 0;

        Event event = Event.builder()
                .eventId(nextEventId())
                .name(request.getName())
                .type(request.getType())
                .date(request.getDate())
                .venue(request.getVenue())
                .city(request.getCity())
                .state(request.getState())
                .country(request.getCountry())
                .address(request.getAddress())
                .capacity(request.getCapacity())
                .zonesCount(request.getZonesCount())
                .entryGates(request.getEntryGates())
                .exitGates(request.getExitGates())
                .lat(request.getLat())
                .lng(request.getLng())
                .dims(request.getDims())
                .description(request.getDescription())
                .organizerDetails(request.getOrganizerDetails())
                .emergencyContact(request.getEmergencyContact())
                .medicalAvailability(request.getMedicalAvailability())
                .securityAvailability(request.getSecurityAvailability())
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .dayType(request.getDayType())
                // Initial staffing estimate straight from capacity. It is
                // recalculated against predicted attendance the first time a
                // prediction is run.
                .staffRequired((int) Math.round(capacity * STAFF_RATIO))
                .volunteersRequired((int) Math.round(capacity * VOLUNTEER_RATIO))
                .createdBy(creatorUserId)
                .build();

        Event saved = eventRepository.save(event);
        String finalName = userDirectory.nameOf(creatorUserId);
        return mapToResponse(saved, finalName != null ? finalName : creatorName);
    }

    /** Partial update: only non-null fields on the request are applied. */
    @Transactional
    public EventResponse updateEvent(Long id, EventUpdateRequest request) {
        Event event = findEvent(id);

        if (request.getName() != null) event.setName(request.getName());
        if (request.getType() != null) event.setType(request.getType());
        if (request.getDate() != null) event.setDate(request.getDate());
        if (request.getVenue() != null) event.setVenue(request.getVenue());
        if (request.getCity() != null) event.setCity(request.getCity());
        if (request.getState() != null) event.setState(request.getState());
        if (request.getCountry() != null) event.setCountry(request.getCountry());
        if (request.getAddress() != null) event.setAddress(request.getAddress());
        if (request.getCapacity() != null) event.setCapacity(request.getCapacity());
        if (request.getZonesCount() != null) event.setZonesCount(request.getZonesCount());
        if (request.getEntryGates() != null) event.setEntryGates(request.getEntryGates());
        if (request.getExitGates() != null) event.setExitGates(request.getExitGates());
        if (request.getLat() != null) event.setLat(request.getLat());
        if (request.getLng() != null) event.setLng(request.getLng());
        if (request.getDims() != null) event.setDims(request.getDims());
        if (request.getStatus() != null) event.setStatus(request.getStatus());
        if (request.getDescription() != null) event.setDescription(request.getDescription());
        if (request.getOrganizerDetails() != null) event.setOrganizerDetails(request.getOrganizerDetails());
        if (request.getEmergencyContact() != null) event.setEmergencyContact(request.getEmergencyContact());
        if (request.getMedicalAvailability() != null) event.setMedicalAvailability(request.getMedicalAvailability());
        if (request.getSecurityAvailability() != null) event.setSecurityAvailability(request.getSecurityAvailability());
        if (request.getStartTime() != null) event.setStartTime(request.getStartTime());
        if (request.getEndTime() != null) event.setEndTime(request.getEndTime());
        if (request.getDayType() != null) event.setDayType(request.getDayType());
        if (request.getAttendanceActual() != null) event.setAttendanceActual(request.getAttendanceActual());
        if (request.getStaffUsed() != null) event.setStaffUsed(request.getStaffUsed());
        if (request.getVolunteersUsed() != null) event.setVolunteersUsed(request.getVolunteersUsed());

        Event saved = eventRepository.save(event);
        return mapToResponse(saved, userDirectory.nameOf(saved.getCreatedBy()));
    }

    @Transactional
    public EventResponse renameEvent(Long id, String newName) {
        Event event = findEvent(id);
        event.setName(newName);
        Event saved = eventRepository.save(event);
        return mapToResponse(saved, userDirectory.nameOf(saved.getCreatedBy()));
    }

    /**
     * Deleting an event cascades in the database to its zones, volunteers,
     * staff, documents, acknowledgements, issues and emergency rows
     * (ON DELETE CASCADE in 1-DATABASE-SQL/schema.sql).
     */
    @Transactional
    public void deleteEvent(Long id) {
        Event event = findEvent(id);
        
        // Relieve staff so they aren't deleted by ON DELETE CASCADE
        List<Staff> assignedStaff = staffRepository.findByEventId(id);
        for (Staff s : assignedStaff) {
            s.setEventId(null);
            s.setZone(null);
        }
        staffRepository.saveAll(assignedStaff);
        staffRepository.flush();

        eventRepository.delete(event);
    }

    /**
     * AI prediction - two stages, both executed by the Python service on :5000.
     *
     *   STAGE 1  a trained RandomForestRegressor predicts attendance from
     *            simulated Instagram / X / Facebook hype metrics derived from
     *            the event's capacity, and returns required staff (7% of
     *            predicted attendance), required volunteers (3%), a crowd-density
     *            band and an ensemble-agreement confidence score.
     *
     *   STAGE 2  that staffing requirement is distributed across the event's
     *            REAL zones, weighted by each zone's capacity and risk level,
     *            with the per-zone totals guaranteed to sum back to the totals
     *            and with every zone guaranteed at least one staff member.
     *
     * This service's job is to supply the real inputs (capacity and the actual
     * zone rows) and to persist the result. It does not compute the prediction
     * itself, and it does not invent numbers if the AI service is down - that
     * surfaces as a 503 through AiServiceUnavailableException.
     *
     * The zone allocations are returned to the caller but NOT written to the
     * database: they are derived data, and persisting them would need a schema
     * change that this feature explicitly avoids.
     */
    @Transactional
    public AIPredictionResponse runAIPrediction(Long id, AIPredictionRequest request) {
        Event event = findEvent(id);

        Integer capacityValue = event.getCapacity();
        if (capacityValue == null || capacityValue <= 0) {
            throw new BadRequestException(
                    "Event capacity must be set before a prediction can be run");
        }
        int capacity = capacityValue;

        // Request values override stored ones for this run only.
        String eventType = request != null && request.getEventType() != null && !request.getEventType().isBlank()
                ? request.getEventType() : event.getType();
        String dayType = request != null && request.getDayType() != null && !request.getDayType().isBlank()
                ? request.getDayType() : event.getDayType();

        // The event's REAL zones. Never fabricated, never hardcoded - if the
        // event has none, an empty list goes out and the AI service answers
        // with an attendance prediction and no zone allocations.
        List<Zone> zones = zoneRepository.findByEventId(event.getId());

        List<AiServiceRequest.ZonePayload> zonePayloads = zones.stream()
                .map(zone -> new AiServiceRequest.ZonePayload(
                        zone.getId(),
                        zone.getCapacity() != null ? zone.getCapacity() : 0,
                        zone.getRiskLevel() != null ? zone.getRiskLevel() : "LOW"))
                .collect(Collectors.toList());

        AiServiceResponse prediction =
                aiPredictionClient.predict(new AiServiceRequest(capacity, zonePayloads));

        int attendance = prediction.getAttendancePredicted();
        String density = prediction.getCrowdDensity() != null ? prediction.getCrowdDensity() : "Unknown";
        int confidence = prediction.getConfidence() != null ? prediction.getConfidence() : 0;
        int staffRequired = prediction.getStaffRequired() != null ? prediction.getStaffRequired() : 0;
        int volunteersRequired = prediction.getVolunteersRequired() != null
                ? prediction.getVolunteersRequired() : 0;

        event.setAttendancePredicted(attendance);
        event.setCrowdDensity(density);
        event.setConfidence(confidence);
        event.setStaffRequired(staffRequired);
        event.setVolunteersRequired(volunteersRequired);
        // Persist the overrides so the stored event and the prediction agree.
        if (eventType != null) event.setType(eventType);
        if (dayType != null) event.setDayType(dayType);
        eventRepository.save(event);

        // Auto-allocate existing staff to this event based on prediction
        List<Staff> currentlyAssigned = staffRepository.findByEventId(event.getId());
        int currentCount = currentlyAssigned.size();

        if (currentCount < staffRequired) {
            int shortage = staffRequired - currentCount;
            List<Staff> availablePool = staffRepository.findByEventIdIsNull();
            int toAssign = Math.min(shortage, availablePool.size());
            for (int i = 0; i < toAssign; i++) {
                Staff s = availablePool.get(i);
                s.setEventId(event.getId());
                staffRepository.save(s);
            }
        }

        return AIPredictionResponse.builder()
                .attendancePredicted(attendance)
                .crowdDensity(density)
                .confidence(confidence)
                .staffRequired(staffRequired)
                .volunteersRequired(volunteersRequired)
                .zoneAllocations(labelAllocations(prediction, zones))
                .build();
    }

    // ------------------------------------------------------------- lifecycle

    /**
     * Planning -> Active.
     *
     * Commits the plan to the ground: every staff member and volunteer on this
     * event who is not yet posted to a zone gets one, weighted by zone capacity
     * and risk using {@link ZoneAllocationPlanner} - the same heuristic the AI
     * service applies in Stage 2.
     *
     * IMPORTANT NUANCE: the AI's zoneAllocations are a REQUIREMENT ("this event
     * needs 216 staff, 62 of them in Zone A"), not a roster. The number of staff
     * and volunteer rows that actually exist is usually far smaller. So what is
     * distributed here is the people you really have, spread across zones in the
     * AI's proportions. Nobody is invented, and no row is created.
     *
     * People already posted to a zone are left exactly as they are - this never
     * overwrites a manual assignment made from the Volunteer Assignment screen.
     *
     * No schema change: only zones/staff.zone and volunteers.zone are written,
     * columns that already exist and are already used by the assignment UI.
     */
    @Transactional
    public EventResponse startEvent(Long id) {
        Event event = findEvent(id);

        if (!isStatus(event, STATUS_PLANNING)) {
            throw new BadRequestException(
                    "Only an event in Planning can be started. This event is currently: "
                            + describeStatus(event));
        }

        List<Zone> zones = zoneRepository.findByEventId(id);
        if (zones.isEmpty()) {
            // The event declares a zone count (events.zones_count) but has no
            // rows in `zones`, so the venue map was drawing placeholders and
            // there was nothing to allocate across. Materialise the layout now.
            zones = materialiseZones(event);
        }
        List<Staff> staff = staffRepository.findByEventId(id);
        List<Volunteer> volunteers = volunteerRepository.findByEventId(id);

        int staffPlaced = 0;
        int volunteersPlaced = 0;

        if (!zones.isEmpty()) {
            List<Staff> unpostedStaff = staff.stream()
                    .filter(s -> isBlank(s.getZone()))
                    .collect(Collectors.toList());
            List<Volunteer> unpostedVolunteers = volunteers.stream()
                    .filter(v -> isBlank(v.getZone()))
                    .collect(Collectors.toList());

            // Staff carry a floor of one per zone; volunteers are supplementary
            // cover, so a quiet zone legitimately gets none.
            staffPlaced = postToZones(unpostedStaff, zones,
                    zoneAllocationPlanner.allocate(unpostedStaff.size(), zones, 1),
                    (person, zoneName) -> person.setZone(zoneName));
            volunteersPlaced = postToZones(unpostedVolunteers, zones,
                    zoneAllocationPlanner.allocate(unpostedVolunteers.size(), zones, 0),
                    (person, zoneName) -> person.setZone(zoneName));

            if (staffPlaced > 0) staffRepository.saveAll(unpostedStaff);
            if (volunteersPlaced > 0) volunteerRepository.saveAll(unpostedVolunteers);
        }

        event.setStatus(STATUS_ACTIVE);
        Event saved = eventRepository.save(event);

        return mapToResponse(saved, userDirectory.nameOf(saved.getCreatedBy()));
    }

    /**
     * Active -> Completed.
     *
     * Records the head-count that actually turned up, which is what turns the
     * prediction into something measurable: ViewEventModal and
     * ReportService.predictionAccuracy() both already compare
     * attendance_actual against attendance_predicted.
     *
     * staffUsed / volunteersUsed are filled from the people genuinely posted to
     * a zone on this event, so the post-event resource summary reports what was
     * deployed rather than what was requested. Both columns already exist.
     */
    @Transactional
    public EventResponse completeEvent(Long id, Integer actualAttendance) {
        Event event = findEvent(id);

        if (!isStatus(event, STATUS_ACTIVE)) {
            throw new BadRequestException(
                    "Only an Active event can be completed. This event is currently: "
                            + describeStatus(event));
        }
        if (actualAttendance == null || actualAttendance < 0) {
            throw new BadRequestException("actualAttendance must be zero or greater");
        }

        List<Staff> assignedStaff = staffRepository.findByEventId(id);
        long staffUsed = assignedStaff.stream()
                .filter(s -> !isBlank(s.getZone()))
                .count();

        // Preserve history
        String history = assignedStaff.stream()
                .map(s -> s.getStaffId() + " (" + s.getName() + ")")
                .collect(Collectors.joining(", "));
        event.setStaffHistory(history.isEmpty() ? null : history);

        // Relieve staff for future events
        for (Staff s : assignedStaff) {
            s.setEventId(null);
            s.setZone(null);
        }
        staffRepository.saveAll(assignedStaff);

        long volunteersUsed = volunteerRepository.findByEventId(id).stream()
                .filter(v -> !isBlank(v.getZone()))
                .count();

        event.setStatus(STATUS_COMPLETED);
        event.setAttendanceActual(actualAttendance);
        event.setStaffUsed((int) staffUsed);
        
        List<Volunteer> temps = volunteerRepository.findByEventId(id);
        long volunteersPresent = temps.stream()
                .filter(v -> "Present".equalsIgnoreCase(v.getAttendance()))
                .count();
        event.setVolunteersUsed(temps.size());
        event.setVolunteersPresent((int) volunteersPresent);

        Event saved = eventRepository.save(event);
        
        volunteerRepository.deleteAll(temps);
        return mapToResponse(saved, userDirectory.nameOf(saved.getCreatedBy()));
    }

    /**
     * Creates the `zones` rows for an event that declares a zone count but has
     * none stored, so that starting it produces a real layout rather than the
     * map's placeholder grid.
     *
     * Capacity is split evenly from events.capacity - that part is arithmetic,
     * not invention.
     *
     * Occupancy and risk are a MODELLING ASSUMPTION, and the only part of this
     * method that is not derived from stored data. SafeEvent has no live crowd
     * sensing and no per-zone history, so expected occupancy is spread with a
     * front-loaded profile - zones nearer the main stage draw bigger crowds -
     * using weights 0.85^i normalised across the zones:
     *
     *     expected_i = predicted attendance x (0.85^i / sum of weights)
     *
     * Risk is then derived from expected_i / capacity_i using exactly the
     * thresholds ZoneService.deriveRiskLevel already applies elsewhere
     * (>=0.95 CRITICAL, >0.80 HIGH, >=0.60 MEDIUM, else LOW), so a zone created
     * here is scored the same way as one an operator created by hand.
     *
     * The organiser can edit any of it afterwards through the existing zone
     * endpoints; this only ever runs when there are no zones at all, so it can
     * never overwrite real data.
     */
    private List<Zone> materialiseZones(Event event) {
        int requested = event.getZonesCount() != null ? event.getZonesCount() : 0;
        if (requested <= 0) {
            return Collections.emptyList();
        }
        // The venue map renders at most 12 cells; keep the data and the drawing
        // in agreement rather than storing zones that can never be shown.
        int count = Math.min(12, requested);

        int capacity = event.getCapacity() != null ? event.getCapacity() : 0;
        int predicted = (event.getAttendancePredicted() != null && event.getAttendancePredicted() > 0)
                ? event.getAttendancePredicted()
                : capacity;

        double[] weights = new double[count];
        double weightSum = 0.0;
        for (int i = 0; i < count; i++) {
            weights[i] = Math.pow(0.85, i);
            weightSum += weights[i];
        }

        int baseCapacity = capacity / count;
        int capacityRemainder = capacity - (baseCapacity * count);

        int[] zoneCapacities = new int[count];
        int[] expected = new int[count];
        int overflow = 0;
        for (int i = 0; i < count; i++) {
            zoneCapacities[i] = baseCapacity + (i < capacityRemainder ? 1 : 0);
            int want = (int) Math.round(predicted * (weights[i] / weightSum));
            // A zone cannot hold more than its own capacity; whoever does not
            // fit spills into the zones behind it rather than evaporating, so
            // the modelled occupancy still sums to the predicted attendance.
            expected[i] = Math.max(0, Math.min(want, zoneCapacities[i]));
            overflow += Math.max(0, want - zoneCapacities[i]);
        }
        for (int i = 0; i < count && overflow > 0; i++) {
            int spare = zoneCapacities[i] - expected[i];
            int take = Math.min(spare, overflow);
            expected[i] += take;
            overflow -= take;
        }

        List<Zone> created = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            int zoneCapacity = zoneCapacities[i];
            String code = zoneCode(i);
            created.add(Zone.builder()
                    .zoneId(code)
                    .name("Zone " + code)
                    .capacity(zoneCapacity)
                    .currentPeople(expected[i])
                    .riskLevel(riskFor(expected[i], zoneCapacity))
                    .eventId(event.getId())
                    .build());
        }
        return zoneRepository.saveAll(created);
    }

    /** A, B, C ... then Z1, Z2 beyond the alphabet. */
    private String zoneCode(int index) {
        return index < 26 ? String.valueOf((char) ('A' + index)) : ("Z" + (index - 25));
    }

    /** Same bands as ZoneService.deriveRiskLevel, kept deliberately identical. */
    private String riskFor(int people, int capacity) {
        if (capacity <= 0) {
            return "LOW";
        }
        double ratio = (double) people / capacity;
        if (ratio >= 0.95) return "CRITICAL";
        if (ratio > 0.80) return "HIGH";
        if (ratio >= 0.60) return "MEDIUM";
        return "LOW";
    }

    /** Sets each person's zone from the planner's per-zone counts. */
    private <T> int postToZones(List<T> people,
                                List<Zone> zones,
                                Map<Long, Integer> perZone,
                                java.util.function.BiConsumer<T, String> setZone) {
        Deque<T> queue = new ArrayDeque<>(people);
        int placed = 0;
        for (Zone zone : zones) {
            int count = perZone.getOrDefault(zone.getId(), 0);
            String zoneName = zone.getName() != null ? zone.getName() : ("Zone " + zone.getZoneId());
            for (int i = 0; i < count && !queue.isEmpty(); i++) {
                setZone.accept(queue.poll(), zoneName);
                placed++;
            }
        }
        return placed;
    }

    /** Case-insensitive so an uppercase ACTIVE from any caller still matches. */
    private boolean isStatus(Event event, String expected) {
        return event.getStatus() != null && event.getStatus().trim().equalsIgnoreCase(expected);
    }

    private String describeStatus(Event event) {
        return isBlank(event.getStatus()) ? "(no status set)" : event.getStatus().trim();
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

    // ---------------------------------------------------------------- model

    /**
     * Attaches each zone's human-facing labels to the AI service's numeric
     * allocations. The AI service only ever sees zones.id, so the operator's
     * own naming ("A" / "Zone A") is re-joined here from the entities that were
     * already loaded - no extra query, and no zone names leave this service.
     *
     * An allocation for a zone that no longer exists is skipped rather than
     * emitted with null labels, which keeps the frontend list clean.
     */
    private List<AIPredictionResponse.ZoneAllocation> labelAllocations(AiServiceResponse prediction,
                                                                      List<Zone> zones) {
        if (prediction.getZoneAllocations() == null || prediction.getZoneAllocations().isEmpty()) {
            return Collections.emptyList();
        }

        Map<Long, Zone> byId = zones.stream()
                .collect(Collectors.toMap(Zone::getId, Function.identity(), (a, b) -> a));

        List<AIPredictionResponse.ZoneAllocation> result = new ArrayList<>();
        for (AiServiceResponse.ZoneAllocationPayload allocation : prediction.getZoneAllocations()) {
            Zone zone = byId.get(allocation.getZoneId());
            if (zone == null) {
                continue;
            }
            result.add(AIPredictionResponse.ZoneAllocation.builder()
                    .zoneId(zone.getId())
                    .zoneCode(zone.getZoneId())
                    .zoneName(zone.getName())
                    .staff(allocation.getStaff() != null ? allocation.getStaff() : 0)
                    .volunteers(allocation.getVolunteers() != null ? allocation.getVolunteers() : 0)
                    .build());
        }
        return result;
    }

    // ------------------------------------------------------------- plumbing

    /**
     * Next EVT-nnn, continuing the sequence already in the events table.
     * Probing past collisions keeps this correct even after an event has been
     * deleted, which a bare count would not.
     */
    private String nextEventId() {
        int next = (int) eventRepository.count() + 1;
        String candidate = String.format("EVT-%03d", next);
        while (eventRepository.existsByEventId(candidate)) {
            next++;
            candidate = String.format("EVT-%03d", next);
        }
        return candidate;
    }

    private Event findEvent(Long id) {
        return eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event not found with id: " + id));
    }

    private EventResponse mapToResponse(Event event, String createdByName) {
        return EventResponse.builder()
                .id(event.getId())
                .eventId(event.getEventId())
                .name(event.getName())
                .type(event.getType())
                .city(event.getCity())
                .state(event.getState())
                .date(event.getDate())
                .venue(event.getVenue())
                .address(event.getAddress())
                .country(event.getCountry())
                .capacity(event.getCapacity())
                .zonesCount(event.getZonesCount())
                .entryGates(event.getEntryGates())
                .exitGates(event.getExitGates())
                .lat(event.getLat())
                .lng(event.getLng())
                .dims(event.getDims())
                .status(event.getStatus())
                .attendancePredicted(event.getAttendancePredicted())
                .crowdDensity(event.getCrowdDensity())
                .confidence(event.getConfidence())
                .staffRequired(event.getStaffRequired())
                .volunteersRequired(event.getVolunteersRequired())
                .attendanceActual(event.getAttendanceActual())
                .staffUsed(event.getStaffUsed())
                .volunteersUsed(event.getVolunteersUsed())
                .description(event.getDescription())
                .organizerDetails(event.getOrganizerDetails())
                .emergencyContact(event.getEmergencyContact())
                .medicalAvailability(event.getMedicalAvailability())
                .securityAvailability(event.getSecurityAvailability())
                .startTime(event.getStartTime())
                .endTime(event.getEndTime())
                .dayType(event.getDayType())
                .createdById(event.getCreatedBy())
                .createdByName(createdByName)
                .createdAt(event.getCreatedAt())
                .build();
    }
}
