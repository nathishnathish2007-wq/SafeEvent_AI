package com.safeevent.micro.user.repository;

import com.safeevent.micro.user.entity.Role;
import com.safeevent.micro.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findByRole(Role role);

    /** Registration queue for the admin dashboard. */
    List<User> findByStatusOrderByCreatedAtDesc(String status);

    List<User> findByStatusInOrderByCreatedAtDesc(List<String> statuses);

    long countByStatus(String status);
}
