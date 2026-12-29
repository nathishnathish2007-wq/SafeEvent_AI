package com.safeevent.macro.staff;

import com.safeevent.macro.event.entity.Event;
import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.staff.entity.Staff;
import com.safeevent.macro.staff.repository.StaffRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class StartupCleanup implements CommandLineRunner {

    private final EventRepository eventRepository;
    private final StaffRepository staffRepository;

    public StartupCleanup(EventRepository eventRepository, StaffRepository staffRepository) {
        this.eventRepository = eventRepository;
        this.staffRepository = staffRepository;
    }

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        System.out.println("--- RUNNING STAFF CLEANUP ---");
        
        // Find all events that SHOULD have staff (e.g. Planning, Active)
        List<Event> allEvents = eventRepository.findAll();
        
        // Let's get the IDs of events that are NOT completed
        Set<Long> validEventIds = allEvents.stream()
                .filter(e -> !"Completed".equalsIgnoreCase(e.getStatus()))
                .map(Event::getId)
                .collect(Collectors.toSet());

        List<Staff> allStaff = staffRepository.findAll();
        int fixed = 0;
        
        for (Staff s : allStaff) {
            if (s.getEventId() != null) {
                if (!validEventIds.contains(s.getEventId())) {
                    System.out.println("Fixing stranded staff: " + s.getStaffId() + " (was attached to " + s.getEventId() + ")");
                    s.setEventId(null);
                    s.setZone(null);
                    fixed++;
                }
            }
        }
        
        if (fixed > 0) {
            staffRepository.saveAll(allStaff);
            System.out.println("--- FIXED " + fixed + " STRANDED STAFF ---");
        } else {
            System.out.println("--- NO STRANDED STAFF FOUND ---");
        }
    }
}
