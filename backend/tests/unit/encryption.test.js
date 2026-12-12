import { randomBytes } from "node:crypto";
import { describe, expect, test } from "vitest";
import { env } from "../../src/config/env.js";
import {
  createDataKeyEnc,
  decryptBytes,
  decryptJson,
  encryptBytes,
  encryptJson,
} from "../../src/utils/encryption.js";

const key = randomBytes(32);
const plain = Buffer.from("Jan Kowalski, zażółć gęślą jaźń", "utf8");

describe("data encryption", () => {
  // Encryption and decryption
  test("should decrypt data with the same key", () => {
    // Given
    const stored = encryptBytes(plain, key);

    // When
    const result = decryptBytes(stored, key);

    // Then
    expect(result.equals(plain)).toBe(true);
  });

  test("should decrypt the same object from JSON", () => {
    // Given
    const value = { name: "CV", skills: ["React"] };
    const stored = encryptJson(value, key);

    // When
    const result = decryptJson(stored, key);

    // Then
    expect(result).toEqual(value);
  });

  test("should not contain the plain text after encrypting", () => {
    // Given
    const secret = Buffer.from("Jan Kowalski", "utf8");

    // When
    const stored = encryptBytes(secret, key);

    // Then
    expect(stored.includes("Kowalski")).toBe(false);
  });

  test("should give different results for the same text", () => {
    // Given
    const text = Buffer.from("Ten sam tekst", "utf8");

    // When
    const first = encryptBytes(text, key);
    const second = encryptBytes(text, key);

    // Then
    expect(first.equals(second)).toBe(false);
  });

  test("should throw for a wrong key", () => {
    // Given
    const stored = encryptBytes(plain, key);

    // When
    const act = () => decryptBytes(stored, randomBytes(32));

    // Then
    expect(act).toThrow();
  });

  // Tampered encrypted data
  test("should throw for a changed initialization vector", () => {
    // Given
    const position = 0;
    const stored = encryptBytes(plain, key);
    stored[position] ^= 1;

    // When
    const act = () => decryptBytes(stored, key);

    // Then
    expect(act).toThrow();
  });

  test("should throw for a changed authentication tag", () => {
    // Given
    const position = 12;
    const stored = encryptBytes(plain, key);
    stored[position] ^= 1;

    // When
    const act = () => decryptBytes(stored, key);

    // Then
    expect(act).toThrow();
  });

  test("should throw for changed content", () => {
    // Given
    const position = 28;
    const stored = encryptBytes(plain, key);
    stored[position] ^= 1;

    // When
    const act = () => decryptBytes(stored, key);

    // Then
    expect(act).toThrow();
  });

  // Data key
  test("should encrypt a 32-byte key with the master key", () => {
    // Given
    const masterKey = env.masterKey;

    // When
    const stored = createDataKeyEnc();

    // Then
    expect(decryptBytes(stored, masterKey)).toHaveLength(32);
  });
});
