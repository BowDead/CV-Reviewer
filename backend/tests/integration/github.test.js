import { describe, expect, test } from "vitest";
import {
  createCandidateWithKey,
  CV_TEXT,
  modelAnswer,
} from "../helpers/data.js";
import { selectRows } from "../helpers/database.js";
import { stubGithub, stubGithubLimit, stubGroq } from "../helpers/network.js";

const LOGIN = "anna-dev";

function repository(id, name, changes = {}) {
  return {
    details: {
      id,
      name,
      description: `Projekt ${LOGIN}`,
      html_url: `https://github.com/${LOGIN}/${name}`,
      topics: ["docker"],
      fork: false,
      size: 10,
      pushed_at: "2026-05-01T10:00:00Z",
      ...changes,
    },
    languages: { JavaScript: 3000, HTML: 1000 },
    readme: `# Sklep\nAutor: ${LOGIN}`,
  };
}

function review(changes = {}) {
  return {
    repositories: [
      {
        id: "r1",
        summary: "Sklep internetowy.",
        falsePositives: [],
        additional: [],
        ...changes,
      },
    ],
  };
}

async function createCandidateWithGithub(
  repositories = [repository(1, "sklep")],
  answer = review(),
) {
  const candidate = await createCandidateWithKey();
  const requests = stubGithub(LOGIN, repositories, answer);
  await candidate.api
    .put("/api/github/account")
    .send({ login: LOGIN })
    .expect(200);
  return { ...candidate, requests };
}

function analyze(candidate) {
  return candidate.api.post("/api/github/repositories/analyze");
}

function findGroqRequest(requests) {
  return requests.find((request) => request.host === "api.groq.com");
}

describe("GitHub account", () => {
  test("should store the login from a URL encrypted", async () => {
    // Given
    const candidate = await createCandidateWithKey();
    stubGithub(LOGIN, [], {});

    // When
    const response = await candidate.api
      .put("/api/github/account")
      .send({ login: `https://github.com/${LOGIN}/` });

    // Then
    expect(response.body).toEqual({ login: LOGIN });
    const [row] = await selectRows("SELECT github_login_enc FROM users");
    expect(row.github_login_enc.includes(LOGIN)).toBe(false);
  });

  test("should return 404 for a login missing on GitHub", async () => {
    // Given
    const candidate = await createCandidateWithKey();
    stubGithub(LOGIN, [], {});

    // When
    const response = await candidate.api
      .put("/api/github/account")
      .send({ login: "nie-ma-takiego" });

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("GITHUB_USER_NOT_FOUND");
  });

  test("should return 409 for analysis without an account", async () => {
    // Given
    const candidate = await createCandidateWithKey();

    // When
    const response = await candidate.api.post(
      "/api/github/repositories/analyze",
    );

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("GITHUB_ACCOUNT_REQUIRED");
  });
});

describe("repository analysis", () => {
  test("should combine skills from the system and model", async () => {
    // Given
    const candidate = await createCandidateWithGithub(
      undefined,
      review({ falsePositives: ["HTML"], additional: ["React"] }),
    );

    // When
    const response = await candidate.api.post(
      "/api/github/repositories/analyze",
    );

    // Then
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ analyzed: 1, failed: 0 });
    const [result] = response.body.repositories;
    expect(result).toMatchObject({
      name: "sklep",
      status: "done",
      summary: "Sklep internetowy.",
    });
    expect(result.skills.map(({ name }) => name).sort()).toEqual([
      "Docker",
      "JavaScript",
      "React",
    ]);
  });

  test("should send no login and temperature 0", async () => {
    // Given
    const candidate = await createCandidateWithGithub();

    // When
    await candidate.api.post("/api/github/repositories/analyze").expect(200);

    // Then
    const { body } = findGroqRequest(candidate.requests);
    expect(body.temperature).toBe(0);
    expect(body.messages[1].content).toContain("Autor: [LOGIN]");
    expect(body.messages[1].content).not.toContain(LOGIN);
  });

  test("should skip forks and empty repositories", async () => {
    // Given
    const candidate = await createCandidateWithGithub([
      repository(1, "sklep"),
      repository(2, "cudzy-projekt", { fork: true }),
      repository(3, "puste", { size: 0 }),
    ]);

    // When
    const response = await candidate.api.post(
      "/api/github/repositories/analyze",
    );

    // Then
    expect(response.body.repositories.map(({ name }) => name)).toEqual([
      "sklep",
    ]);
  });

  test("should not send unchanged repositories again", async () => {
    // Given
    const candidate = await createCandidateWithGithub();
    await analyze(candidate).expect(200);
    const requests = stubGithub(LOGIN, [repository(1, "sklep")], review());

    // When
    const response = await candidate.api.post(
      "/api/github/repositories/analyze",
    );

    // Then
    expect(response.body).toMatchObject({ analyzed: 0, unchanged: 1 });
    expect(findGroqRequest(requests)).toBeUndefined();
  });

  test("should remove a repository deleted on GitHub", async () => {
    // Given
    const candidate = await createCandidateWithGithub();
    await analyze(candidate).expect(200);
    stubGithub(LOGIN, [repository(2, "nowe")], review());

    // When
    const response = await candidate.api.post(
      "/api/github/repositories/analyze",
    );

    // Then
    expect(response.body.repositories.map(({ name }) => name)).toEqual([
      "nowe",
    ]);
  });

  test("should return 429 with wait time at rate limit", async () => {
    // Given
    const candidate = await createCandidateWithGithub();
    stubGithubLimit(Date.now() + 5 * 60_000);

    // When
    const response = await candidate.api.post(
      "/api/github/repositories/analyze",
    );

    // Then
    expect(response.status).toBe(429);
    expect(response.body.error).toBe("GITHUB_RATE_LIMIT");
    expect(response.body.params.minutes).toBeGreaterThanOrEqual(5);
  });
});

describe("repositories in CV analysis", () => {
  test("should send repositories only with useGithub", async () => {
    // Given
    const candidate = await createCandidateWithGithub();
    await analyze(candidate).expect(200);
    const requests = stubGroq(modelAnswer());
    const path = "/api/cv/analyze";

    // When
    await candidate.api.post(path).send({ text: CV_TEXT }).expect(200);
    await candidate.api
      .post(path)
      .send({ text: CV_TEXT, useGithub: true })
      .expect(200);

    // Then
    const [without, withGithub] = requests.map(
      (request) => request.body.messages[1].content,
    );
    expect(without).not.toContain("<github>");
    expect(withGithub).toContain("<github>\n- sklep: Sklep internetowy.");
    expect(withGithub).not.toContain(LOGIN);
  });
});
