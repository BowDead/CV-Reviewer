import { describe, expect, test } from "vitest";
import { createAccount } from "../helpers/accounts.js";
import {
  createCandidateWithProfile,
  createInvitation,
  createPosition,
  CV_TEXT,
  invite,
  saveCv,
} from "../helpers/data.js";

function respond({ candidate, invitation }, body) {
  return candidate.api
    .post(`/api/invitations/${invitation.id}/respond`)
    .send(body);
}

describe("candidate search", () => {
  test("should return only published profiles", async () => {
    // Given
    const published = await createCandidateWithProfile();
    await createCandidateWithProfile({ published: false });
    const { api } = await createAccount("employer");

    // When
    const response = await api.get("/api/candidates");

    // Then
    expect(response.body.candidates.map(({ id }) => id)).toEqual([
      published.id,
    ]);
  });

  test("should return each candidate's match for position", async () => {
    // Given
    await createCandidateWithProfile();
    const employer = await createAccount("employer");
    const position = await createPosition(employer, ["React", "Docker"]);

    // When
    const response = await employer.api
      .get("/api/candidates")
      .query({ positionId: position.id, minMatch: 50 });

    // Then
    expect(response.body.candidates[0].match).toMatchObject({
      score: 50,
      missing: ["Docker"],
    });
  });

  test("should not return the candidate's email", async () => {
    // Given
    const candidate = await createCandidateWithProfile();
    const { api } = await createAccount("employer");

    // When
    const response = await api.get(`/api/candidates/${candidate.id}`);

    // Then
    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).not.toContain(candidate.email);
  });
});

describe("invitation", () => {
  test("should show a sent invitation as unread", async () => {
    // Given
    const { candidate, invitation } = await createInvitation();

    // When
    const response = await candidate.api.get("/api/invitations");

    // Then
    expect(response.body.invitations).toEqual([
      expect.objectContaining({
        id: invitation.id,
        status: "pending",
        unread: true,
      }),
    ]);
  });

  test("should return 409 for a repeated invitation", async () => {
    // Given
    const { candidate, employer, position } = await createInvitation();

    // When
    const response = await employer.api
      .post(`/api/positions/${position.id}/invitations`)
      .send({ candidateId: candidate.id, message: "Ponownie" });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("INVITATION_EXISTS");
  });

  test("should return 404 for an unpublished profile", async () => {
    // Given
    const candidate = await createCandidateWithProfile({ published: false });
    const employer = await createAccount("employer");
    const position = await createPosition(employer);

    // When
    const response = await employer.api
      .post(`/api/positions/${position.id}/invitations`)
      .send({ candidateId: candidate.id, message: "Zapraszamy" });

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("CANDIDATE_NOT_FOUND");
  });

  test("should hide messages from an outsider", async () => {
    // Given
    const { invitation } = await createInvitation();
    const stranger = await createAccount("employer");

    // When
    const response = await stranger.api.get(
      `/api/invitations/${invitation.id}/messages`,
    );

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("INVITATION_NOT_FOUND");
  });
});

describe("invitation answer", () => {
  test("should share email and CV after acceptance", async () => {
    // Given
    const context = await createInvitation();
    const { candidate, employer, invitation } = context;

    // When
    const accepted = await candidate.api
      .post(`/api/invitations/${invitation.id}/respond`)
      .send({ accept: true, cvId: candidate.cvId });

    // Then
    expect(accepted.status).toBe(200);
    const list = await employer.api.get("/api/invitations");
    expect(list.body.invitations[0]).toMatchObject({
      status: "accepted",
      hasSharedCv: true,
      candidate: { email: candidate.email },
    });
    const cv = await employer.api.get(`/api/invitations/${invitation.id}/cv`);
    expect(cv.text).toBe(CV_TEXT);
  });

  test("should hide email and CV before an answer", async () => {
    // Given
    const { employer, invitation } = await createInvitation();

    // When
    const list = await employer.api.get("/api/invitations");
    const cv = await employer.api.get(`/api/invitations/${invitation.id}/cv`);

    // Then
    expect(list.body.invitations[0].candidate.email).toBeNull();
    expect(cv.status).toBe(404);
    expect(cv.body.error).toBe("SHARED_CV_NOT_FOUND");
  });

  test("should return 404 for another candidate's CV", async () => {
    // Given
    const context = await createInvitation();
    const stranger = await createAccount("candidate");
    const cv = await saveCv(stranger);

    // When
    const response = await context.candidate.api
      .post(`/api/invitations/${context.invitation.id}/respond`)
      .send({ accept: true, cvId: cv.id });

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("CV_NOT_FOUND");
  });

  test("should return 409 for a message after decline", async () => {
    // Given
    const context = await createInvitation();
    const { employer, invitation } = context;
    await respond(context, { accept: false }).expect(200);

    // When
    const response = await employer.api
      .post(`/api/invitations/${invitation.id}/messages`)
      .send({ text: "Czy na pewno?" });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("INVITATION_CLOSED");
  });

  test("should return 409 for a second answer", async () => {
    // Given
    const context = await createInvitation();
    await respond(context, { accept: false }).expect(200);

    // When
    const response = await context.candidate.api
      .post(`/api/invitations/${context.invitation.id}/respond`)
      .send({ accept: true, cvId: context.candidate.cvId });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("INVITATION_ALREADY_ANSWERED");
  });
});

describe("conversation", () => {
  test("should return messages in sending order", async () => {
    // Given
    const { candidate, employer, invitation } = await createInvitation();
    const path = `/api/invitations/${invitation.id}/messages`;
    await candidate.api.post(path).send({ text: "Dziękuję" }).expect(201);

    // When
    const response = await employer.api.get(path);

    // Then
    expect(
      response.body.messages.map(({ sender, body }) => [sender, body]),
    ).toEqual([
      ["employer", "Zapraszamy na rozmowę"],
      ["candidate", "Dziękuję"],
    ]);
  });

  test("should mark the invitation as read when opened", async () => {
    // Given
    const { candidate, invitation } = await createInvitation();

    // When
    await candidate.api
      .get(`/api/invitations/${invitation.id}/messages`)
      .expect(200);

    // Then
    const response = await candidate.api.get("/api/invitations");
    expect(response.body.invitations[0].unread).toBe(false);
  });

  test("should return only the employer's own invitations", async () => {
    // Given
    const { candidate } = await createInvitation();
    const other = await createAccount("employer");
    const position = await createPosition(other);
    const own = await invite(other, position.id, candidate.id);

    // When
    const response = await other.api.get("/api/invitations");

    // Then
    expect(response.body.invitations.map(({ id }) => id)).toEqual([own.id]);
  });
});
