package com.safeevent.macro.staff.service;

import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.ResourceNotFoundException;
import com.safeevent.macro.staff.dto.StaffRequest;
import com.safeevent.macro.staff.dto.StaffResponse;
import com.safeevent.macro.staff.dto.StaffUpdateRequest;
import com.safeevent.macro.staff.entity.Staff;
import com.safeevent.macro.staff.repository.StaffRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class StaffService {

    private final StaffRepository staffRepository;
    private final EventRepository eventRepository;

    public StaffService(StaffRepository staffRepository, EventRepository eventRepository) {
        this.staffRepository = staffRepository;
        this.eventRepository = eventRepository;
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getStaffByEventId(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id " + eventId);
        }
        return staffRepository.findByEventId(eventId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @org.springframework.transaction.annotation.Transactional
    public org.springframework.data.domain.Page<StaffResponse> getAllStaff(org.springframework.data.domain.Pageable pageable, String search) {
        // --- DYNAMIC CLEANUP (Runs on dashboard load) ---
        java.util.List<com.safeevent.macro.event.entity.Event> allEvents = eventRepository.findAll();
        java.util.Set<Long> validEventIds = allEvents.stream()
                .filter(e -> !"Completed".equalsIgnoreCase(e.getStatus()))
                .map(com.safeevent.macro.event.entity.Event::getId)
                .collect(java.util.stream.Collectors.toSet());

        java.util.List<Staff> allStaff = staffRepository.findAll();
        boolean needsSave = false;
        for (Staff s : allStaff) {
            if (s.getEventId() != null && !validEventIds.contains(s.getEventId())) {
                s.setEventId(null);
                s.setZone(null);
                needsSave = true;
            }
        }
        if (needsSave) {
            staffRepository.saveAll(allStaff);
            staffRepository.flush();
        }
        // ------------------------------------------------

        org.springframework.data.domain.Page<Staff> page;
        if (search != null && !search.isBlank()) {
            page = staffRepository.findByStaffIdContainingIgnoreCaseOrNameContainingIgnoreCase(search, search, pageable);
        } else {
            page = staffRepository.findAll(pageable);
        }
        return page.map(this::mapToResponse);
    }

    @Transactional(readOnly = true)
    public StaffResponse getStaffByEmail(String email) { 
        List<Staff> list = staffRepository.findByEmail(email); 
        if (list.isEmpty()) throw new ResourceNotFoundException("No staff profile found for current user: " + email); 
        return mapToResponse(list.get(0)); 
    } 

    @Transactional(readOnly = true)
    public StaffResponse getStaffById(Long id) {
        return mapToResponse(findStaff(id));
    }

    @Transactional
    public StaffResponse createStaff(Long eventId, StaffRequest request) {
        requireEvent(eventId);

        Staff staff = Staff.builder()
                .staffId(nextStaffId())
                .name(request.getName())
                .email(request.getEmail())
                .phone(request.getPhone())
                .department(request.getDepartment() != null ? request.getDepartment() : "Operations")
                .role(request.getRole())
                .zone(request.getZone())
                .status(request.getStatus() != null ? request.getStatus() : "On Duty")
                .eventId(eventId)
                .build();

        return mapToResponse(staffRepository.save(staff));
    }

    /** Partial update - supports the roster's status-only toggle. */
    @Transactional
    public StaffResponse updateStaff(Long id, StaffUpdateRequest request) {
        Staff staff = findStaff(id);

        if (request.getName() != null) staff.setName(request.getName());
        if (request.getEmail() != null) staff.setEmail(request.getEmail());
        if (request.getPhone() != null) staff.setPhone(request.getPhone());
        if (request.getDepartment() != null) staff.setDepartment(request.getDepartment());
        if (request.getRole() != null) staff.setRole(request.getRole());
        if (request.getZone() != null) staff.setZone(request.getZone());
        if (request.getStatus() != null) staff.setStatus(request.getStatus());

        return mapToResponse(staffRepository.save(staff));
    }

    @Transactional
    public void deleteStaff(Long id) {
        staffRepository.delete(findStaff(id));
    }

    /**
     * Next STF-nnn, numbered across the table because staff_id is UNIQUE in the
     * schema (the previous per-event counter collided across events).
     */
    private String nextStaffId() {
        long total = staffRepository.count();
        int next = (int) total + 1;
        String candidate = String.format("STF-%03d", next);
        while (staffRepository.existsByStaffId(candidate)) {
            next++;
            candidate = String.format("STF-%03d", next);
        }
        return candidate;
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private Staff findStaff(Long id) {
        return staffRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + id));
    }

    private StaffResponse mapToResponse(Staff staff) {
        return StaffResponse.builder()
                .id(staff.getId())
                .staffId(staff.getStaffId())
                .name(staff.getName())
                .email(staff.getEmail())
                .phone(staff.getPhone())
                .department(staff.getDepartment())
                .role(staff.getRole())
                .zone(staff.getZone())
                .status(staff.getStatus())
                .eventId(staff.getEventId())
                .userId(staff.getUserId())
                .build();
    }
}
