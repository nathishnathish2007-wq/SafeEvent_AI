package com.safeevent.macro.zone.repository;

import com.safeevent.macro.zone.entity.Zone;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ZoneRepository extends JpaRepository<Zone, Long> {

    List<Zone> findByEventId(Long eventId);

    Optional<Zone> findByZoneIdAndEventId(String zoneId, Long eventId);

    boolean existsByZoneIdAndEventId(String zoneId, Long eventId);

    long countByEventId(Long eventId);
}
