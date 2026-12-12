import { describe, expect, test } from "vitest";
import {
  containsQuote,
  keepRewritesFromCv,
  scoreCv,
} from "../../src/services/cv-scoring.service.js";

const QUOTE = "Skrócenie czasu odpowiedzi o 40%";

function words(count) {
  return Array.from({ length: count }, () => "słowo").join(" ");
}

function skills(count) {
  return Array.from({ length: count }, (_, index) => `Umiejętność ${index}`);
}

function answer(id, level, evidence = "") {
  return { id, level, evidence, comment: "" };
}

function findCategory(result, name) {
  return result.categories.find((category) => category.name === name);
}

function findCriterion(result, id) {
  return result.categories
    .flatMap((category) => category.criteria)
    .find((criterion) => criterion.id === id);
}

describe("criteria checked by the system", () => {
  // CV length thresholds
  test("should give length level 0 for 149 words", () => {
    // Given
    const count = 149;
    const level = 0;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 1 for 150 words", () => {
    // Given
    const count = 150;
    const level = 1;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 1 for 249 words", () => {
    // Given
    const count = 249;
    const level = 1;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 2 for 250 words", () => {
    // Given
    const count = 250;
    const level = 2;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 2 for 1200 words", () => {
    // Given
    const count = 1200;
    const level = 2;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 1 for 1201 words", () => {
    // Given
    const count = 1201;
    const level = 1;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 1 for 1800 words", () => {
    // Given
    const count = 1800;
    const level = 1;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  test("should give length level 0 for 1801 words", () => {
    // Given
    const count = 1801;
    const level = 0;
    const text = words(count);

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "length").level).toBe(level);
  });

  // Skills count thresholds
  test("should give skills level 0 for 3 skills", () => {
    // Given
    const count = 3;
    const level = 0;
    const found = skills(count);

    // When
    const result = scoreCv("CV", [], found);

    // Then
    expect(findCriterion(result, "skillsCount").level).toBe(level);
  });

  test("should give skills level 1 for 4 skills", () => {
    // Given
    const count = 4;
    const level = 1;
    const found = skills(count);

    // When
    const result = scoreCv("CV", [], found);

    // Then
    expect(findCriterion(result, "skillsCount").level).toBe(level);
  });

  test("should give skills level 1 for 7 skills", () => {
    // Given
    const count = 7;
    const level = 1;
    const found = skills(count);

    // When
    const result = scoreCv("CV", [], found);

    // Then
    expect(findCriterion(result, "skillsCount").level).toBe(level);
  });

  test("should give skills level 2 for 8 skills", () => {
    // Given
    const count = 8;
    const level = 2;
    const found = skills(count);

    // When
    const result = scoreCv("CV", [], found);

    // Then
    expect(findCriterion(result, "skillsCount").level).toBe(level);
  });

  // Contact data
  test("should give contact level 0 without contact data", () => {
    // Given
    const level = 0;
    const text = "CV";

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "contact").level).toBe(level);
  });

  test("should give contact level 1 for only an email", () => {
    // Given
    const level = 1;
    const text = "jan@example.com";

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "contact").level).toBe(level);
  });

  test("should give contact level 2 for email and phone", () => {
    // Given
    const level = 2;
    const text = "jan@example.com 600 700 800";

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "contact").level).toBe(level);
  });

  test("should give contact level 2 for anonymized data", () => {
    // Given
    const level = 2;
    const text = "[EMAIL] [TELEFON]";

    // When
    const result = scoreCv(text, [], []);

    // Then
    expect(findCriterion(result, "contact").level).toBe(level);
  });
});

describe("criteria rated by the model", () => {
  test("should keep the level for a quote in the CV", () => {
    // Given
    const answers = [answer("metrics", 2, QUOTE)];

    // When
    const result = scoreCv(QUOTE, answers, []);

    // Then
    expect(findCriterion(result, "metrics")).toMatchObject({
      level: 2,
      evidence: QUOTE,
    });
  });

  test("should lower the level for a quote not in the CV", () => {
    // Given
    const invented = "Wzrost sprzedaży o 90%";
    const answers = [answer("metrics", 2, invented)];

    // When
    const result = scoreCv(QUOTE, answers, []);

    // Then
    expect(findCriterion(result, "metrics")).toMatchObject({
      level: 1,
      evidence: "",
    });
  });

  test("should keep the level when no quote is required", () => {
    // Given
    const answers = [answer("correctness", 2)];

    // When
    const result = scoreCv(QUOTE, answers, []);

    // Then
    expect(findCriterion(result, "correctness").level).toBe(2);
  });

  test("should leave a criterion without answer unrated", () => {
    // Given
    const answers = [];

    // When
    const result = scoreCv(QUOTE, answers, []);

    // Then
    expect(findCriterion(result, "metrics").level).toBeNull();
  });
});

describe("final score", () => {
  test("should score a category by rated criteria only", () => {
    // Given
    const answers = [answer("consistency", 0), answer("correctness", 2)];

    // When
    const result = scoreCv("CV", answers, []);

    // Then
    expect(findCategory(result, "Język i styl").score).toBe(5);
  });

  test("should not score a category with no rated criteria", () => {
    // Given
    const answers = [];

    // When
    const result = scoreCv("CV", answers, []);

    // Then
    expect(findCategory(result, "Doświadczenie").score).toBeNull();
  });

  test("should average categories into the overall score", () => {
    // Given
    const text = `jan@example.com 600 700 800 github.com/jan ${words(300)}`;
    const answers = [answer("correctness", 0)];

    // When
    const result = scoreCv(text, answers, skills(8));

    // Then
    expect(result.categories.map((category) => category.score)).toEqual([
      10,
      10,
      null,
      10,
      0,
    ]);
    expect(result.overallScore).toBe(7.5);
  });

  test("should return equal results for the same data", () => {
    // Given
    const answers = [answer("metrics", 2, QUOTE)];

    // When
    const first = scoreCv(QUOTE, answers, skills(5));
    const second = scoreCv(QUOTE, answers, skills(5));

    // Then
    expect(second).toEqual(first);
  });
});

describe("quote checking", () => {
  // Quotes with formatting differences
  test("should find a quote in another letter case", () => {
    // Given
    const quote = "SKRÓCENIE CZASU odpowiedzi o 40%";
    const text = `- ${QUOTE}`;

    // When
    const result = containsQuote(text, quote);

    // Then
    expect(result).toBe(true);
  });

  test("should find a quote despite Markdown marks", () => {
    // Given
    const quote = "**Skrócenie czasu** odpowiedzi o 40%";
    const text = `- ${QUOTE}`;

    // When
    const result = containsQuote(text, quote);

    // Then
    expect(result).toBe(true);
  });

  test("should find a quote despite other whitespace", () => {
    // Given
    const quote = "Skrócenie   czasu\nodpowiedzi o 40%";
    const text = `- ${QUOTE}`;

    // When
    const result = containsQuote(text, quote);

    // Then
    expect(result).toBe(true);
  });

  // Empty quote
  test("should not find an empty quote", () => {
    // Given
    const quote = "  ";

    // When
    const result = containsQuote(QUOTE, quote);

    // Then
    expect(result).toBe(false);
  });

  // Rewrites
  test("should remove rewrites of sentences not in the CV", () => {
    // Given
    const fromCv = { original: QUOTE, improved: "A", reason: "B" };
    const invented = { original: "Kierowanie zespołem", improved: "C" };

    // When
    const result = keepRewritesFromCv([fromCv, invented], QUOTE);

    // Then
    expect(result).toEqual([fromCv]);
  });
});
