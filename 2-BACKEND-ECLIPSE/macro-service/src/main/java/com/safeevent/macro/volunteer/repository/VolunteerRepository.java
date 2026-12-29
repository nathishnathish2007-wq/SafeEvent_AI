package com.safeevent.macro.volunteer.repository;

import com.safeevent.macro.volunteer.entity.Volunteer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface VolunteerRepository extends JpaRepository<Volunteer, Long> {

    List<Volunteer> findByEventId(Long eventId);

    Optional<Volunteer> findByVolunteerId(String volunteerId);

    List<Volunteer> findByZone(String zone);

    List<Volunteer> findByUserId(Long userId);

    long countByEventId(Long eventId);


    long countByEventIdAndZone(Long eventId, String zone);


    long countByEventIdAndAttendance(Long eventId, String attendance);


    long countByEventIdAndStatus(Long eventId, String status);


    boolean existsByVolunteerId(String volunteerId);
    boolean existsByVolunteerIdAndEventId(String volunteerId, Long eventId);
    Optional<Volunteer> findBySessionDeviceIdAndUserId(String sessionDeviceId, Long userId);

}
