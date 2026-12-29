package com.safeevent.micro.auth.service;

import com.safeevent.micro.auth.dto.AuthResponse;
import com.safeevent.micro.auth.dto.LoginRequest;
import com.safeevent.micro.auth.dto.RegisterRequest;
import com.safeevent.micro.auth.dto.RegistrationResponse;
import com.safeevent.micro.exception.AccountNotApprovedException;
import com.safeevent.micro.exception.BadRequestException;
import com.safeevent.micro.exception.DuplicateResourceException;
import com.safeevent.micro.exception.ResourceNotFoundException;
import com.safeevent.micro.security.JwtUtil;
import com.safeevent.micro.user.entity.AccountStatus;
import com.safeevent.micro.user.entity.Role;
import com.safeevent.micro.user.entity.User;
import com.safeevent.micro.user.repository.UserRepository;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.Set;

/**
 * Login and registration. The only place in the system where a password is
 * checked and a JWT is minted.
 */
@Service
public class AuthService {

    /**
     * Roles a member of the public may REQUEST.
     *
     * ADMIN is absent by design - an administrator can approve accounts, read
     * every event and see the whole user directory, so it can never come from
     * an anonymous HTTP request. Admins are seeded (1-DATABASE-SQL/data.sql) or
     * promoted in the database by someone who already has that access.
     *
     * VOLUNTEER is absent too: volunteers are enrolled by an organiser through
     * the roster screens, which is how a volunteer ends up attached to a
     * specific event in the first place.
     */
    private static final Set<Role> SELF_REGISTERABLE_ROLES = EnumSet.of(Role.ORGANIZER, Role.STAFF);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil,
                       AuthenticationManager authenticationManager) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.authenticationManager = authenticationManager;
    }

    /**
     * Email + password -> user -> role + status -> token.
     *
     * Order matters. The password is verified FIRST, through Spring Security's
     * AuthenticationManager (BCrypt against the stored hash), and only then is
     * the approval status consulted. Checking status first would let anyone
     * discover which addresses have pending registrations just by submitting a
     * junk password.
     *
     * The role in the response comes from the user's database record. It is
     * never derived from the email address.
     */
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        // Wrong password -> BadCredentialsException -> 401 (GlobalExceptionHandler).
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword()));

        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        AccountStatus status = user.accountStatus();
        if (status != AccountStatus.APPROVED) {
            throw new AccountNotApprovedException(switch (status) {
                case PENDING -> "Your account is awaiting administrator approval.";
                case REJECTED -> "Your account registration has been rejected.";
                default -> "Your account is not active.";
            });
        }

        return AuthResponse.builder()
                .token(jwtUtil.generateToken(user))
                .email(user.getEmail())
                .name(user.getName())
                .role(user.getRole().name())
                .userId(user.getId())
                .status(status.name())
                .build();
    }

    /**
     * Creates a PENDING account and returns NO token.
     *
     * The caller cannot reach any dashboard until an administrator flips the
     * account to APPROVED, which is the entire point: SafeEvent holds venue
     * layouts, evacuation routes and staff rosters, so "signed up" must not
     * mean "authorised".
     */
    @Transactional
    public RegistrationResponse register(RegisterRequest request) {
        Role role = resolveSelfRegisterableRole(request.getRole());

        // Backend check; the UNIQUE index on users.email is the second layer.
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new DuplicateResourceException("An account with this email already exists.");
        }

        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .name(request.getName())
                .role(role)
                .phone(request.getPhone())
                .status(AccountStatus.PENDING.name())
                .build();

        User saved = userRepository.save(user);

        return RegistrationResponse.builder()
                .userId(saved.getId())
                .email(saved.getEmail())
                .name(saved.getName())
                .role(saved.getRole().name())
                .status(AccountStatus.PENDING.name())
                .message("Registration received. An administrator must approve your "
                        + "account before you can sign in.")
                .build();
    }

    /**
     * Accepts ORGANIZER / ORGANISER (either spelling) and STAFF. Anything else -
     * notably a crafted request asking for ADMIN or VOLUNTEER - is refused.
     */
    private Role resolveSelfRegisterableRole(String requested) {
        if (requested == null || requested.isBlank()) {
            throw new BadRequestException("Please choose whether you are registering as Organiser or Staff.");
        }

        String normalised = requested.trim().toUpperCase();
        if (normalised.equals("ORGANISER")) {
            normalised = Role.ORGANIZER.name();
        }

        Role role;
        try {
            role = Role.valueOf(normalised);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Unknown role: " + requested);
        }

        if (!SELF_REGISTERABLE_ROLES.contains(role)) {
            throw new BadRequestException(
                    "Accounts with the " + role.name() + " role cannot be created through sign-up.");
        }
        return role;
    }
}
