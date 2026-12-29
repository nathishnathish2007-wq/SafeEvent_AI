package com.safeevent.macro.userref;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * Read-only access to user display names. Only findAllById / findById are
 * used - nothing here saves or deletes.
 */
@Repository
public interface UserRefRepository extends JpaRepository<UserRef, Long> {

    List<UserRef> findByIdIn(List<Long> ids);
}
