import { describe, expect, test } from "vitest";
import {
  anonymize,
  anonymizeCv,
  guessFullName,
} from "../../src/services/anonymizer.service.js";

function toLabels(segments) {
  return segments.map((segment) => segment.label ?? segment.text).join("");
}

describe("personal data anonymization", () => {
  // Personal data replaced with labels
  test("should replace an email with [EMAIL]", () => {
    // Given
    const text = "Kontakt: jan.kowalski@example.com";
    const expected = "Kontakt: [EMAIL]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a phone with spaces with [TELEFON]", () => {
    // Given
    const text = "Tel: 600 700 800";
    const expected = "Tel: [TELEFON]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a phone with prefix with [TELEFON]", () => {
    // Given
    const text = "Tel: +48 600-700-800";
    const expected = "Tel: [TELEFON]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a PESEL number with [PESEL]", () => {
    // Given
    const text = "PESEL: 90010112345";
    const expected = "PESEL: [PESEL]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a GitHub link with [LINK GITHUB]", () => {
    // Given
    const text = "https://github.com/jkowalski";
    const expected = "[LINK GITHUB]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace LinkedIn link with [LINK LINKEDIN]", () => {
    // Given
    const text = "linkedin.com/in/jkowalski";
    const expected = "[LINK LINKEDIN]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace another link with [LINK]", () => {
    // Given
    const text = "Blog: https://moj-blog.pl";
    const expected = "Blog: [LINK]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a street address with [ADRES]", () => {
    // Given
    const text = "Adres: ul. Długa 12/3";
    const expected = "Adres: [ADRES]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace address without street with [ADRES]", () => {
    // Given
    const text = "Lipowa 5, 33-100 Tarnów";
    const expected = "[ADRES]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a postal code with [KOD POCZTOWY]", () => {
    // Given
    const text = "Okolice 33-100";
    const expected = "Okolice [KOD POCZTOWY]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  test("should replace a birth date with [DATA]", () => {
    // Given
    const text = "Data urodzenia: 01.02.1999";
    const expected = "Data urodzenia: [DATA]";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(expected);
  });

  // Ordinary CV content left unchanged
  test("should keep an employment period", () => {
    // Given
    const text = "Programista, 2019 - 2023";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(text);
  });

  test("should keep a number of users", () => {
    // Given
    const text = "Aplikacja dla 15000 osób";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(text);
  });

  test("should keep technology names", () => {
    // Given
    const text = "Node.js, ASP.NET, C++";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(text);
  });

  // Whole CV text
  test("should hide every occurrence of the full name", () => {
    // Given
    const text = "Jan Kowalski\nProgramista\nPodpis: Jan Kowalski";

    // When
    const segments = anonymize(text);

    // Then
    expect(toLabels(segments)).toBe(
      "[IMIĘ I NAZWISKO]\nProgramista\nPodpis: [IMIĘ I NAZWISKO]",
    );
  });

  test("should keep segments joining into the original", () => {
    // Given
    const text = "Jan Kowalski\njan@example.com, tel. 600 700 800\nJava";

    // When
    const segments = anonymize(text);

    // Then
    expect(segments.map((segment) => segment.text).join("")).toBe(text);
  });
});

describe("full name recognition", () => {
  // Name formats
  test("should find a full name in a plain line", () => {
    // Given
    const text = "Anna Nowak\nTester";
    const expected = "Anna Nowak";

    // When
    const result = guessFullName(text);

    // Then
    expect(result).toBe(expected);
  });

  test("should find a full name in a Markdown heading", () => {
    // Given
    const text = "# Anna Nowak\n\n**Tester**";
    const expected = "Anna Nowak";

    // When
    const result = guessFullName(text);

    // Then
    expect(result).toBe(expected);
  });

  test("should find a whole double surname", () => {
    // Given
    const text = "Anna Nowak-Zięba\nTester";
    const expected = "Anna Nowak-Zięba";

    // When
    const result = guessFullName(text);

    // Then
    expect(result).toBe(expected);
  });

  // Missing name
  test("should return null without a name in 3 lines", () => {
    // Given
    const text = "CV\nprogramista\n2024\nAnna Nowak";

    // When
    const result = guessFullName(text);

    // Then
    expect(result).toBeNull();
  });
});

describe("input validation", () => {
  // Invalid input
  test("should throw CV_TEXT_MISSING for no text", () => {
    // Given
    const text = undefined;
    const code = "CV_TEXT_MISSING";
    const status = 400;

    // When
    const act = () => anonymizeCv(text);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });

  test("should throw CV_TEXT_MISSING for only spaces", () => {
    // Given
    const text = "   ";
    const code = "CV_TEXT_MISSING";
    const status = 400;

    // When
    const act = () => anonymizeCv(text);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });

  test("should throw CV_TEXT_TOO_LONG over the limit", () => {
    // Given
    const text = "a".repeat(50_001);
    const code = "CV_TEXT_TOO_LONG";
    const status = 413;

    // When
    const act = () => anonymizeCv(text);

    // Then
    expect(act).toThrow(expect.objectContaining({ code, status }));
  });
});
