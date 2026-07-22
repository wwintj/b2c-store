import assert from "node:assert/strict";
import { passwordPolicy, validatePasswordPolicy } from "../src/lib/auth/password-policy";

assert.equal(passwordPolicy.minLength, 12);
assert.equal(passwordPolicy.maxLength, 128);
assert.equal(validatePasswordPolicy("short"), "password_too_short");
assert.equal(validatePasswordPolicy(" ".repeat(12)), "password_blank");
assert.equal(validatePasswordPolicy("password123"), "password_weak");
assert.equal(validatePasswordPolicy("x".repeat(129)), "password_too_long");
assert.equal(validatePasswordPolicy("Correct horse battery staple"), null);
assert.equal(passwordPolicy.weakPasswords.has("password123"), true);
console.log("Password policy checks passed.");
