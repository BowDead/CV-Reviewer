import { describe, expect, test } from "vitest";
import { createSkillDetector } from "../../src/services/skills/skill-detector.service.js";

function skill(name, options = {}) {
  return {
    name,
    aliases: [],
    caseSensitive: false,
    githubLanguage: null,
    ...options,
  };
}

const detector = createSkillDetector([
  skill("Java", { caseSensitive: true, aliases: ["Javy", "Javie"] }),
  skill("JavaScript", { aliases: ["JS"], githubLanguage: "JavaScript" }),
  skill("C", { caseSensitive: true }),
  skill("C++", { aliases: ["CPP"] }),
  skill("C#"),
  skill("Go", { caseSensitive: true, aliases: ["Golang"] }),
  skill("Node.js", { caseSensitive: true, aliases: ["Node"] }),
  skill(".NET", { aliases: ["ASP.NET"] }),
  skill("Python"),
]);

function names(skills) {
  return skills.map((item) => item.name);
}

describe("skill detection in text", () => {
  // Skills that must be found
  test("should find a full skill name", () => {
    // Given
    const text = "Programowanie w JavaScript";
    const expected = ["JavaScript"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should map an alias to its skill", () => {
    // Given
    const text = "Testy w JS";
    const expected = ["JavaScript"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find an inflected form in base form", () => {
    // Given
    const text = "Trzy lata w Javie";
    const expected = ["Java"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find names in any letter case", () => {
    // Given
    const text = "javascript i cpp";
    const expected = ["JavaScript", "C++"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find an alias at the end of a sentence", () => {
    // Given
    const text = "Testy w JS.";
    const expected = ["JavaScript"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find a name starting with a dot", () => {
    // Given
    const text = "Backend w .NET";
    const expected = [".NET"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find every name separated by commas", () => {
    // Given
    const text = "Java, C#, Go";
    const expected = ["Java", "C#", "Go"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  // Similar names that must not be confused
  test("should not find Java inside JavaScript", () => {
    // Given
    const text = "JavaScript";
    const unexpected = "Java";

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).not.toContain(unexpected);
  });

  test("should not find C inside C++", () => {
    // Given
    const text = "C++";
    const unexpected = "C";

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).not.toContain(unexpected);
  });

  test("should not find C inside C#", () => {
    // Given
    const text = "C#";
    const unexpected = "C";

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).not.toContain(unexpected);
  });

  test("should not find Go as a plain word", () => {
    // Given
    const text = "go home";
    const unexpected = "Go";

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).not.toContain(unexpected);
  });

  test("should not find Go inside a word", () => {
    // Given
    const text = "Google";
    const unexpected = "Go";

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).not.toContain(unexpected);
  });

  // Extra matches kept on purpose
  test("should find JavaScript and Node.js in Node.js", () => {
    // Given
    const text = "Serwer w Node.js.";
    const expected = ["JavaScript", "Node.js"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find JavaScript in Vue.js", () => {
    // Given
    const text = "Frontend w Vue.js";
    const expected = ["JavaScript"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  test("should find a name after a dot without space", () => {
    // Given
    const text = "backend.Python";
    const expected = ["Python"];

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual(expected);
  });

  // No skills
  test("should return an empty list without skills", () => {
    // Given
    const text = "Obsługa klienta i praca w zespole";

    // When
    const skills = detector.detect(text);

    // Then
    expect(names(skills)).toEqual([]);
  });
});

describe("single skill lookup", () => {
  test("should find an alias in any case and spacing", () => {
    // Given
    const name = "  golang ";

    // When
    const result = detector.find(name);

    // Then
    expect(result.name).toBe("Go");
  });

  test("should map a GitHub language to its skill", () => {
    // Given
    const language = "JavaScript";

    // When
    const result = detector.findByLanguage(language);

    // Then
    expect(result.name).toBe("JavaScript");
  });

  test("should return null for an unknown name", () => {
    // Given
    const name = "Cobol";

    // When
    const result = detector.find(name);

    // Then
    expect(result).toBeNull();
  });
});
