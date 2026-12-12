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
  test("should return the report reason and conversation", async () => {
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

  test("should return 409 when the report already exists", async () => {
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

  test("should return 409 when resolving a report twice", async () => {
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
  test("should block the employer at once", async () => {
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

  test("should restore access after unblocking", async () => {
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

  test("should return 409 when blocking own account", async () => {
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

  test("should hide a blocked candidate from search", async () => {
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

  test("should return 409 for a blocked position", async () => {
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
  test("should detect a skill added by the admin", async () => {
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

  test("should remove a rejected skill from the dictionary", async () => {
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

  test("should return 409 for a duplicate name in any case", async () => {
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
