package com.safeevent.macro.staff.repository;

import com.safeevent.macro.staff.entity.Staff;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface StaffRepository extends JpaRepository<Staff, Long> {

    List<Staff> findByEventId(Long eventId);

    Optional<Staff> findByStaffId(String staffId);

    List<Staff> findByDepartment(String department);

    List<Staff> findByUserId(Long userId);
    List<Staff> findByEmail(String email);

    long countByEventId(Long eventId);

    long countByEventIdAndZone(Long eventId, String zone);

    long countByEventIdAndStatus(Long eventId, String status);

    boolean existsByStaffId(String staffId);

    List<Staff> findByEventIdIsNull();

    org.springframework.data.domain.Page<Staff> findByStaffIdContainingIgnoreCaseOrNameContainingIgnoreCase(String search1, String search2, org.springframework.data.domain.Pageable pageable);

    org.springframework.data.domain.Page<Staff> findAll(org.springframework.data.domain.Pageable pageable);
}
