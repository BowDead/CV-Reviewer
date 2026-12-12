import { describe, expect, test } from "vitest";
import { hashPassword, verifyPassword } from "../../src/utils/password.js";

const PASSWORD = "Haslo12345";

describe("passwords", () => {
  // Hashing and verification
  test("should accept a correct password", async () => {
    // Given
    const hash = await hashPassword(PASSWORD);

    // When
    const result = await verifyPassword(PASSWORD, hash);

    // Then
    expect(result).toBe(true);
  });

  test("should reject a wrong password", async () => {
    // Given
    const hash = await hashPassword(PASSWORD);

    // When
    const result = await verifyPassword("haslo12345", hash);

    // Then
    expect(result).toBe(false);
  });

  test("should not keep the password in the hash", async () => {
    // Given
    const password = "TajneHaslo1";

    // When
    const hash = await hashPassword(password);

    // Then
    expect(hash).toMatch(/^scrypt\$/);
    expect(hash).not.toContain(password);
  });

  test("should give different hashes for one password", async () => {
    // Given
    const password = "TajneHaslo1";

    // When
    const first = await hashPassword(password);
    const second = await hashPassword(password);

    // Then
    expect(first).not.toBe(second);
  });

  // Malformed stored hashes
  test("should reject an empty stored hash", async () => {
    // Given
    const stored = "";

    // When
    const result = await verifyPassword(PASSWORD, stored);

    // Then
    expect(result).toBe(false);
  });

  test("should reject a stored hash without parts", async () => {
    // Given
    const stored = "zwykly-tekst";

    // When
    const result = await verifyPassword(PASSWORD, stored);

    // Then
    expect(result).toBe(false);
  });

  test("should reject a hash of another algorithm", async () => {
    // Given
    const stored = "bcrypt$sol$skrot";

    // When
    const result = await verifyPassword(PASSWORD, stored);

    // Then
    expect(result).toBe(false);
  });

  test("should reject a stored hash without hash part", async () => {
    // Given
    const stored = "scrypt$sol";

    // When
    const result = await verifyPassword(PASSWORD, stored);

    // Then
    expect(result).toBe(false);
  });
});
