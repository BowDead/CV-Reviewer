import { describe, expect, test } from "vitest";
import {
  MAX_OFFER_REPOSITORIES,
  selectRepositories,
} from "../../src/services/offers/repository-selection.service.js";

const offer = {
  requiredSkills: ["React", "SQL"],
  niceToHaveSkills: ["Docker", "Git"],
};

function repository(name, skills, extra = {}) {
  return {
    id: name,
    name,
    url: `https://github.com/test/${name}`,
    status: "done",
    pushedAt: "2026-01-01T00:00:00Z",
    skills: skills.map((skill) => ({ name: skill })),
    ...extra,
  };
}

function names(repositories) {
  return repositories.map((item) => item.name);
}

describe("repository selection for an offer", () => {
  test("should put required skills first", () => {
    // Given
    const repositories = [
      repository("mile-widziane", ["Docker", "Git"]),
      repository("wymagane", ["React"]),
    ];

    // When
    const selected = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(names(selected)).toEqual(["wymagane", "mile-widziane"]);
  });

  test("should break ties by all matching skills", () => {
    // Given
    const repositories = [
      repository("jedna", ["React"]),
      repository("dwie", ["SQL", "Docker"]),
    ];

    // When
    const selected = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(names(selected)).toEqual(["dwie", "jedna"]);
  });

  test("should put the most recently pushed first on tie", () => {
    // Given
    const repositories = [
      repository("starsze", ["React"]),
      repository("nowsze", ["React"], { pushedAt: "2026-06-01T00:00:00Z" }),
    ];

    // When
    const selected = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(names(selected)).toEqual(["nowsze", "starsze"]);
  });

  test("should skip a repository without common skills", () => {
    // Given
    const repositories = [
      repository("inne", ["Java"]),
      repository("pasujące", ["SQL"]),
    ];

    // When
    const selected = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(names(selected)).toEqual(["pasujące"]);
  });

  test("should skip repositories not analyzed yet", () => {
    // Given
    const repositories = [
      repository("oczekujące", ["React"], { status: "pending" }),
      repository("nieudane", ["React"], { status: "failed" }),
      repository("gotowe", ["SQL"]),
    ];

    // When
    const selected = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(names(selected)).toEqual(["gotowe"]);
  });

  test("should return at most 3 repositories", () => {
    // Given
    const repositories = ["a", "b", "c", "d"].map((name) =>
      repository(name, ["React"]),
    );

    // When
    const result = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(result).toHaveLength(3);
  });

  test("should list only matching skills, required first", () => {
    // Given
    const repositories = [repository("api", ["Docker", "Java", "react"])];

    // When
    const [result] = selectRepositories(
      offer,
      repositories,
      MAX_OFFER_REPOSITORIES,
    );

    // Then
    expect(result.matchedSkills).toEqual(["react", "Docker"]);
  });
});
