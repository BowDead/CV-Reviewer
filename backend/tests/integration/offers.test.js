import { describe, expect, test } from "vitest";
import { createAccount } from "../helpers/accounts.js";
import { createCandidateWithProfile } from "../helpers/data.js";
import { stubGroq, stubSolidJobs } from "../helpers/network.js";

const FULL_MATCH = "11111111-1111-4111-8111-111111111111";
const HALF_MATCH = "22222222-2222-4222-8222-222222222222";
const NO_MATCH = "33333333-3333-4333-8333-333333333333";
const UNKNOWN = "44444444-4444-4444-8444-444444444444";

function job(jobOfferKey, title, skillNames) {
  return {
    jobOfferKey,
    title,
    company: "Firma",
    locations: ["Kraków"],
    isRemote: true,
    url: `https://solid.jobs/${jobOfferKey}`,
    updatedAt: "2026-01-01T00:00:00Z",
    description: "<p>Praca przy <b>panelu</b></p>",
    skills: skillNames.map((name) => ({ name, level: "Regular" })),
  };
}

const JOBS = [
  job(NO_MATCH, "PHP Developer", ["PHP"]),
  job(HALF_MATCH, "Fullstack", ["React", "PHP"]),
  job(FULL_MATCH, "Frontend", ["React", "TS"]),
];

async function createCandidateWithOffers() {
  const candidate = await createCandidateWithProfile();
  stubSolidJobs(JOBS);
  await candidate.api.get("/api/offers").expect(200);
  return candidate;
}

describe("offer list", () => {
  test("given offers with different matches when GET /api/offers then the offers are sorted by match and non-matching offers are skipped", async () => {
    // Given
    const candidate = await createCandidateWithProfile();
    stubSolidJobs(JOBS);

    // When
    const response = await candidate.api.get("/api/offers");

    // Then
    expect(response.status).toBe(200);
    expect(
      response.body.offers.map(({ title, match }) => [title, match.score]),
    ).toEqual([
      ["Frontend", 100],
      ["Fullstack", 50],
    ]);
  });

  test("given skill aliases in an offer when GET /api/offers then the skill names follow the dictionary", async () => {
    // Given
    const candidate = await createCandidateWithOffers();

    // When
    const response = await candidate.api.get("/api/offers");

    // Then
    expect(response.body.offers[0].requiredSkills).toEqual([
      "React",
      "TypeScript",
    ]);
  });

  test("given offers already fetched when GET /api/offers again then Solid.Jobs is not called", async () => {
    // Given
    const candidate = await createCandidateWithOffers();
    const requests = stubSolidJobs(JOBS);

    // When
    await candidate.api.get("/api/offers").expect(200);

    // Then
    expect(requests).toHaveLength(0);
  });

  test("given a candidate without a profile when GET /api/offers then 404 PROFILE_NOT_FOUND is returned", async () => {
    // Given
    const { api } = await createAccount("candidate");

    // When
    const response = await api.get("/api/offers");

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("PROFILE_NOT_FOUND");
  });
});

describe("offer details", () => {
  test("given a known offer when GET /api/offers/:id then the description without HTML and the missing skills are returned", async () => {
    // Given
    const candidate = await createCandidateWithOffers();

    // When
    const response = await candidate.api.get(`/api/offers/${HALF_MATCH}`);

    // Then
    expect(response.status).toBe(200);
    expect(response.body.description).toBe("Praca przy panelu");
    expect(response.body.match.missing).toEqual(["PHP"]);
    expect(response.body.insight).toBeNull();
  });

  test("given an unknown offer when GET /api/offers/:id then 404 OFFER_NOT_FOUND is returned", async () => {
    // Given
    const candidate = await createCandidateWithOffers();

    // When
    const response = await candidate.api.get(`/api/offers/${UNKNOWN}`);

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("OFFER_NOT_FOUND");
  });
});

describe("offer insight", () => {
  test("given a model comment when POST /api/offers/:id/insight then the insight is returned and saved", async () => {
    // Given
    const candidate = await createCandidateWithOffers();
    stubGroq({ comment: "Projekt rozwija znajomość React." });

    // When
    const created = await candidate.api.post(
      `/api/offers/${FULL_MATCH}/insight`,
    );

    // Then
    expect(created.body).toMatchObject({
      comment: "Projekt rozwija znajomość React.",
      cached: false,
    });
    const details = await candidate.api.get(`/api/offers/${FULL_MATCH}`);
    expect(details.body.insight.comment).toBe(created.body.comment);
  });

  test("given a saved insight when POST /api/offers/:id/insight again then the insight comes from the database", async () => {
    // Given
    const candidate = await createCandidateWithOffers();
    const path = `/api/offers/${FULL_MATCH}/insight`;
    const requests = stubGroq({ comment: "Praca zdalna." });
    await candidate.api.post(path).expect(200);

    // When
    const response = await candidate.api.post(path);

    // Then
    expect(response.body.cached).toBe(true);
    expect(requests).toHaveLength(1);
  });

  test("given an empty model comment when POST /api/offers/:id/insight then 502 AI_EMPTY_RESPONSE is returned", async () => {
    // Given
    const candidate = await createCandidateWithOffers();
    stubGroq({ comment: "" });

    // When
    const response = await candidate.api.post(
      `/api/offers/${FULL_MATCH}/insight`,
    );

    // Then
    expect(response.status).toBe(502);
    expect(response.body.error).toBe("AI_EMPTY_RESPONSE");
  });
});
