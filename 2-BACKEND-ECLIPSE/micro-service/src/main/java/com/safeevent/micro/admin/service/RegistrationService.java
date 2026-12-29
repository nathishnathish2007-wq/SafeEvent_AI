package com.safeevent.micro.admin.service;

import com.safeevent.micro.exception.BadRequestException;
import com.safeevent.micro.user.dto.UserResponse;
import com.safeevent.micro.user.entity.AccountStatus;
import com.safeevent.micro.user.entity.Role;
import com.safeevent.micro.user.entity.User;
import com.safeevent.micro.user.repository.UserRepository;
import com.safeevent.micro.user.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

/**
 * The administrator's side of the approval workflow: review the queue of
 * self-registrations and decide each one.
 *
 * Every decision is logged. Granting someone access to confidential event and
 * emergency data is exactly the kind of action that should leave a trace.
 */
@Service
public class RegistrationService {

    private static final Logger log = LoggerFactory.getLogger(RegistrationService.class);

    private final UserRepository userRepository;
    private final UserService userService;

    public RegistrationService(UserRepository userRepository, UserService userService) {
        this.userRepository = userRepository;
        this.userService = userService;
    }

    /**
     * Registration queue, newest first.
     *
     * @param status PENDING (default), APPROVED, REJECTED, or ALL
     */
    @Transactional(readOnly = true)
    public List<UserResponse> listRegistrations(String status) {
        String requested = status == null || status.isBlank()
                ? AccountStatus.PENDING.name()
                : status.trim().toUpperCase();

        List<User> users;
        if (requested.equals("ALL")) {
            users = userRepository.findByStatusInOrderByCreatedAtDesc(
                    Arrays.stream(AccountStatus.values()).map(Enum::name).toList());
        } else {
            AccountStatus parsed = parseStatus(requested);
            users = userRepository.findByStatusOrderByCreatedAtDesc(parsed.name());
            // Legacy rows still carrying 'Active' are approved accounts that
            // predate this workflow; include them when APPROVED is requested so
            // the directory is complete before the migration has been run.
            if (parsed == AccountStatus.APPROVED) {
                users = new java.util.ArrayList<>(users);
                users.addAll(userRepository.findByStatusOrderByCreatedAtDesc("Active"));
            }
        }

        return users.stream()
                .map(userService::mapToResponse)
                .collect(Collectors.toList());
    }

    /** How many accounts are waiting - drives the badge on the admin nav. */
    @Transactional(readOnly = true)
    public long countPending() {
        return userRepository.countByStatus(AccountStatus.PENDING.name());
    }

    /** PENDING or REJECTED -> APPROVED. The user can log in immediately after. */
    @Transactional
    public UserResponse approve(Long userId, String decidedByEmail) {
        User user = userService.getUserById(userId);
        guardAdminAccount(user, "approved");

        user.setAccountStatus(AccountStatus.APPROVED);
        User saved = userRepository.save(user);

        log.info("Registration APPROVED: userId={} email={} role={} by={}",
                saved.getId(), saved.getEmail(), saved.getRole(), decidedByEmail);

        return userService.mapToResponse(saved);
    }

    /**
     * PENDING or APPROVED -> REJECTED. Rejecting an already-approved account is
     * how access is revoked; the holder's existing token stops working on the
     * next request because JwtAuthenticationFilter re-reads the status.
     */
    @Transactional
    public UserResponse reject(Long userId, String decidedByEmail, String note) {
        User user = userService.getUserById(userId);
        guardAdminAccount(user, "rejected");

        user.setAccountStatus(AccountStatus.REJECTED);
        User saved = userRepository.save(user);

        log.info("Registration REJECTED: userId={} email={} role={} by={} note={}",
                saved.getId(), saved.getEmail(), saved.getRole(), decidedByEmail,
                note == null ? "-" : note);

        return userService.mapToResponse(saved);
    }

    /**
     * Administrators are outside the approval workflow. Allowing one admin to
     * reject another would make it possible to lock every administrator out of
     * the system through the API, with no way back in but a manual database
     * edit.
     */
    private void guardAdminAccount(User user, String action) {
        if (user.getRole() == Role.ADMIN) {
            throw new BadRequestException("Administrator accounts cannot be " + action + ".");
        }
    }

    private AccountStatus parseStatus(String value) {
        try {
            return AccountStatus.valueOf(value);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException(
                    "Unknown status '" + value + "'. Use PENDING, APPROVED, REJECTED or ALL.");
        }
    }
}
