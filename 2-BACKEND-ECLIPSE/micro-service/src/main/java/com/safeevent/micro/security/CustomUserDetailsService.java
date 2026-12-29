package com.safeevent.micro.security;

import com.safeevent.micro.user.entity.User;
import com.safeevent.micro.user.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/**
 * Loads a user from the `users` table for Spring Security. Only micro-service
 * has this - macro-service builds its Authentication straight from the token's
 * claims and never touches the users table for auth.
 */
@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with email: " + email));

        // Carries role AND approval status; see SafeEventUserDetails for why the
        // status is not expressed through Spring's isEnabled() flag.
        return new SafeEventUserDetails(user);
    }
}
