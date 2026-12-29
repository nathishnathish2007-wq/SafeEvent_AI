package com.safeevent.micro.exception;

/**
 * Thrown when credentials are correct but the account is not APPROVED.
 *
 * Deliberately distinct from BadCredentialsException: the password WAS right,
 * so telling the user "awaiting approval" rather than "invalid password" is
 * both honest and more useful. It leaks nothing an attacker could not learn by
 * attempting to register the same address.
 */
public class AccountNotApprovedException extends RuntimeException {
    public AccountNotApprovedException(String message) {
        super(message);
    }
}
