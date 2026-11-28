import { describe, expect, test } from "vitest";
import { createAccount } from "../helpers/accounts.js";
import {
  createCandidateWithKey,
  createCandidateWithProfile,
  createInvitation,
  createPosition,
  CV_TEXT,
  modelAnswer,
} from "../helpers/data.js";
import { stubGroq } from "../helpers/network.js";

async function createReport() {
  const context = await createInvitation();
  const admin = await createAccount("admin");
  const response = await context.candidate.api
    .post(`/api/invitations/${context.invitation.id}/report`)
    .send({ reason: "Podejrzana oferta" })
    .expect(201);
  return { ...context, admin, reportId: response.body.id };
}

describe("reports", () => {
  test("given a report when GET /api/admin/reports then the reason and the conversation are returned", async () => {
    // Given
    const { admin, reportId } = await createReport();

    // When
    const response = await admin.api.get("/api/admin/reports");

    // Then
    expect(response.body.reports).toEqual([
      expect.objectContaining({
        id: reportId,
        reason: "Podejrzana oferta",
        messages: [expect.objectContaining({ body: "Zapraszamy na rozmowę" })],
      }),
    ]);
  });

  test("given an open report when POST /api/invitations/:id/report then 409 REPORT_EXISTS is returned", async () => {
    // Given
    const { candidate, invitation } = await createReport();

    // When
    const response = await candidate.api
      .post(`/api/invitations/${invitation.id}/report`)
      .send({ reason: "Jeszcze raz" });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("REPORT_EXISTS");
  });

  test("given an open report when POST /api/admin/reports/:id/resolve twice then 409 REPORT_ALREADY_RESOLVED is returned the second time", async () => {
    // Given
    const { admin, reportId } = await createReport();
    const path = `/api/admin/reports/${reportId}/resolve`;

    // When
    const first = await admin.api.post(path);
    const second = await admin.api.post(path);

    // Then
    expect(first.body.resolvedAt).not.toBeNull();
    expect(second.status).toBe(409);
    expect(second.body.error).toBe("REPORT_ALREADY_RESOLVED");
  });
});

describe("blocking", () => {
  test("given an active employer when PUT /api/admin/users/:id/block then the employer gets 403 ACCOUNT_BLOCKED at once", async () => {
    // Given
    const admin = await createAccount("admin");
    const employer = await createAccount("employer");

    // When
    await admin.api
      .put(`/api/admin/users/${employer.id}/block`)
      .send({ blocked: true })
      .expect(200);

    // Then
    const response = await employer.api.get("/api/positions");
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("ACCOUNT_BLOCKED");
  });

  test("given a blocked employer when PUT /api/admin/users/:id/block with false then the employer's access is restored", async () => {
    // Given
    const admin = await createAccount("admin");
    const employer = await createAccount("employer");
    const path = `/api/admin/users/${employer.id}/block`;
    await admin.api.put(path).send({ blocked: true }).expect(200);

    // When
    await admin.api.put(path).send({ blocked: false }).expect(200);

    // Then
    const response = await employer.api.get("/api/positions");
    expect(response.status).toBe(200);
  });

  test("given the admin's own account when PUT /api/admin/users/:id/block then 409 CANNOT_BLOCK_SELF is returned", async () => {
    // Given
    const admin = await createAccount("admin");

    // When
    const response = await admin.api
      .put(`/api/admin/users/${admin.id}/block`)
      .send({ blocked: true });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("CANNOT_BLOCK_SELF");
  });

  test("given a blocked candidate when GET /api/candidates then the candidate's profile is not returned", async () => {
    // Given
    const admin = await createAccount("admin");
    const candidate = await createCandidateWithProfile();
    await admin.api
      .put(`/api/admin/users/${candidate.id}/block`)
      .send({ blocked: true })
      .expect(200);

    // When
    const response = await admin.api.get("/api/candidates");

    // Then
    expect(response.body.candidates).toEqual([]);
  });

  test("given a blocked position when POST /api/positions/:id/invitations then 409 POSITION_BLOCKED is returned", async () => {
    // Given
    const admin = await createAccount("admin");
    const employer = await createAccount("employer");
    const candidate = await createCandidateWithProfile();
    const position = await createPosition(employer);
    await admin.api
      .put(`/api/admin/positions/${position.id}/block`)
      .send({ blocked: true })
      .expect(200);

    // When
    const response = await employer.api
      .post(`/api/positions/${position.id}/invitations`)
      .send({ candidateId: candidate.id, message: "Zapraszamy" });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("POSITION_BLOCKED");
  });
});

describe("skill dictionary", () => {
  test("given a skill added by the admin when POST /api/cv/analyze then the new skill is detected", async () => {
    // Given
    const admin = await createAccount("admin");
    const candidate = await createCandidateWithKey();
    await admin.api
      .post("/api/admin/skills")
      .send({ name: "Svelte", aliases: ["SvelteKit"] })
      .expect(201);
    stubGroq(modelAnswer());

    // When
    const response = await candidate.api
      .post("/api/cv/analyze")
      .send({ text: `${CV_TEXT}, SvelteKit` });

    // Then
    expect(response.body.skills).toContainEqual(
      expect.objectContaining({ name: "Svelte", source: "system" }),
    );
  });

  test("given a skill when PATCH /api/admin/skills/:id with rejected then the skill disappears from the dictionary", async () => {
    // Given
    const admin = await createAccount("admin");
    const created = await admin.api
      .post("/api/admin/skills")
      .send({ name: "Cobol" })
      .expect(201);

    // When
    await admin.api
      .patch(`/api/admin/skills/${created.body.id}`)
      .send({ status: "rejected" })
      .expect(200);

    // Then
    const response = await admin.api.get("/api/skills");
    const names = response.body.skills.map((skill) => skill.name);
    expect(names).not.toContain("Cobol");
  });

  test("given an existing name in another letter case when POST /api/admin/skills then 409 SKILL_EXISTS is returned", async () => {
    // Given
    const admin = await createAccount("admin");

    // When
    const response = await admin.api
      .post("/api/admin/skills")
      .send({ name: "REACT" });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("SKILL_EXISTS");
  });
});
