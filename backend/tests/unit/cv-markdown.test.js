import { describe, expect, test } from "vitest";
import {
  buildCvMarkdown,
  normalizeCreatorCv,
} from "../../src/utils/cv-markdown.js";

describe("creator data cleanup", () => {
  test("should remove repeated and empty skills", () => {
    // Given
    const fields = {
      headline: "Tester",
      skills: [" React ", "react", "", "SQL"],
    };

    // When
    const result = normalizeCreatorCv(fields);

    // Then
    expect(result.skills).toEqual(["React", "SQL"]);
  });

  test("should skip empty list entries", () => {
    // Given
    const fields = {
      headline: "Tester",
      experience: [{ title: " ", company: "" }, { title: "Tester" }],
      education: [{ degree: "", school: "" }],
      languages: [{ name: "", level: "B2" }],
    };

    // When
    const result = normalizeCreatorCv(fields);

    // Then
    expect(result.experience).toHaveLength(1);
    expect(result.education).toEqual([]);
    expect(result.languages).toEqual([]);
  });
});

describe("CV Markdown building", () => {
  test("should use the headline as title without a name", () => {
    // Given
    const fields = { headline: "Frontend Developer" };
    const cv = normalizeCreatorCv(fields);

    // When
    const result = buildCvMarkdown(cv);

    // Then
    expect(result).toBe("# Frontend Developer");
  });

  test("should put email and phone on one line", () => {
    // Given
    const fields = {
      fullName: "Anna Nowak",
      headline: "Tester",
      email: "anna@example.com",
      phone: "600 700 800",
    };
    const cv = normalizeCreatorCv(fields);

    // When
    const result = buildCvMarkdown(cv);

    // Then
    expect(result).toBe(
      "# Anna Nowak\n\n**Tester**\n\nanna@example.com · 600 700 800",
    );
  });

  test("should skip sections without data", () => {
    // Given
    const fields = { headline: "Tester", skills: ["SQL"] };
    const cv = normalizeCreatorCv(fields);

    // When
    const result = buildCvMarkdown(cv);

    // Then
    expect(result).toBe("# Tester\n\n## Umiejętności\n\nSQL");
  });

  test("should write a job with period and highlights", () => {
    // Given
    const fields = {
      headline: "Tester",
      experience: [
        {
          title: "Tester",
          company: "Firma",
          start: "2024",
          end: "2026",
          highlights: ["Testy API", " "],
        },
      ],
    };
    const cv = normalizeCreatorCv(fields);

    // When
    const result = buildCvMarkdown(cv);

    // Then
    expect(result).toBe(
      "# Tester\n\n## Doświadczenie\n\n### Tester, Firma\n2024 – 2026\n\n- Testy API",
    );
  });

  test("should write education and languages", () => {
    // Given
    const fields = {
      headline: "Tester",
      education: [{ degree: "Informatyka", school: "Uczelnia" }],
      languages: [{ name: "Angielski", level: "B2" }, { name: "Polski" }],
    };
    const cv = normalizeCreatorCv(fields);

    // When
    const result = buildCvMarkdown(cv);

    // Then
    expect(result).toContain("### Informatyka, Uczelnia");
    expect(result).toContain("- Angielski – B2\n- Polski");
  });
});
