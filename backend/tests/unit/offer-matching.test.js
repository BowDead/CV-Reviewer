import { describe, expect, test } from "vitest";
import {
  matchOffer,
  rankOffers,
} from "../../src/services/offers/offer-matching.service.js";

function offer(requiredSkills, niceToHaveSkills = [], extra = {}) {
  return {
    requiredSkills,
    niceToHaveSkills,
    updatedAt: "2026-11-01",
    ...extra,
  };
}

describe("offer matching", () => {
  // Match percentage
  test("should score 100 for all required skills", () => {
    // Given
    const score = 100;
    const required = ["React", "SQL"];
    const niceToHave = [];
    const userSkills = ["react", "sql"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  test("should score 50 for half of required skills", () => {
    // Given
    const score = 50;
    const required = ["React", "SQL"];
    const niceToHave = [];
    const userSkills = ["react"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  test("should score 33 for one of three required skills", () => {
    // Given
    const score = 33;
    const required = ["React", "SQL", "Git"];
    const niceToHave = [];
    const userSkills = ["git"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  test("should score 0 without common skills", () => {
    // Given
    const score = 0;
    const required = ["React"];
    const niceToHave = [];
    const userSkills = ["java"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  test("should score 60 for half required and all bonus", () => {
    // Given
    const score = 60;
    const required = ["React", "SQL"];
    const niceToHave = ["Git"];
    const userSkills = ["react", "git"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  test("should cap the score at 100", () => {
    // Given
    const score = 100;
    const required = ["React"];
    const niceToHave = ["Git"];
    const userSkills = ["react", "git"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  test("should score 10 for only nice-to-have, all matched", () => {
    // Given
    const score = 10;
    const required = [];
    const niceToHave = ["Git"];
    const userSkills = ["git"];
    const target = offer(required, niceToHave);

    // When
    const result = matchOffer(target, new Set(userSkills));

    // Then
    expect(result.score).toBe(score);
  });

  // Matched and missing skills
  test("should list matched and missing skills", () => {
    // Given
    const target = offer(["React", "SQL"], ["Git", "Docker"]);
    const userSkills = new Set(["react", "git"]);

    // When
    const result = matchOffer(target, userSkills);

    // Then
    expect(result.matched).toEqual(["React", "Git"]);
    expect(result.missing).toEqual(["SQL"]);
  });
});

describe("offer ranking", () => {
  const userSkills = new Set(["react"]);

  function titles(offers) {
    return offers.map((item) => item.title);
  }

  test("should put best first and skip zero scores", () => {
    // Given
    const half = offer(["React", "SQL"], [], { title: "połowa" });
    const full = offer(["React"], [], { title: "całość" });
    const none = offer(["Java"], [], { title: "nic" });

    // When
    const ranked = rankOffers([half, none, full], userSkills, 10);

    // Then
    expect(titles(ranked)).toEqual(["całość", "połowa"]);
  });

  test("should put the newer offer first on a tie", () => {
    // Given
    const older = offer(["React"], [], {
      title: "starsza",
      updatedAt: "2026-11-01",
    });
    const newer = offer(["React"], [], {
      title: "nowsza",
      updatedAt: "2026-11-10",
    });

    // When
    const ranked = rankOffers([older, newer], userSkills, 10);

    // Then
    expect(titles(ranked)).toEqual(["nowsza", "starsza"]);
  });

  test("should return no more offers than the limit", () => {
    // Given
    const offers = Array.from({ length: 5 }, () => offer(["React"]));

    // When
    const result = rankOffers(offers, userSkills, 3);

    // Then
    expect(result).toHaveLength(3);
  });
});
