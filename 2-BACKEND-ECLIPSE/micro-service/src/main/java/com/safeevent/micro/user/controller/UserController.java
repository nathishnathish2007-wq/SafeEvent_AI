package com.safeevent.micro.user.controller;

import com.safeevent.micro.user.dto.UserResponse;
import com.safeevent.micro.user.dto.UserUpdateRequest;
import com.safeevent.micro.user.entity.User;
import com.safeevent.micro.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET  /api/users/me   -> apiGetCurrentUser()
 *   PUT  /api/users/me   -> apiUpdateCurrentUser(payload)
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    /**
     * Profile of whoever owns the bearer token.
     * 200 OK / 401 if the token is missing or invalid.
     */
    @GetMapping("/me")
    public ResponseEntity<UserResponse> getCurrentUser() {
        User user = userService.getUserByEmail(currentEmail());
        return ResponseEntity.ok(userService.mapToResponse(user));
    }

    /**
     * Update own profile (name / phone / status).
     * 200 OK / 400 on validation failure / 401 without a valid token.
     */
    @PutMapping("/me")
    public ResponseEntity<UserResponse> updateCurrentUser(@Valid @RequestBody UserUpdateRequest request) {
        User current = userService.getUserByEmail(currentEmail());
        return ResponseEntity.ok(userService.updateUser(current.getId(), request));
    }

    /**
     * Full user directory. Admin only - enforced with @PreAuthorize here
     * rather than a requestMatcher, so the rule sits next to the method it
     * guards. 200 OK / 401 / 403.
     */
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<UserResponse>> getAllUsers() {
        return ResponseEntity.ok(userService.getAllUsers());
    }

    /** Single user by id. Admin only. 200 OK / 401 / 403 / 404. */
    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> getUserById(@PathVariable Long id) {
        return ResponseEntity.ok(userService.mapToResponse(userService.getUserById(id)));
    }

    /** The JwtAuthenticationFilter puts the token's subject (email) here. */
    private String currentEmail() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication.getName();
    }
}
