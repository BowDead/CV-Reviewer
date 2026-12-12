import { describe, expect, test } from "vitest";
import { createAccount, guest } from "../helpers/accounts.js";
import {
  createCandidateWithProfile,
  createPosition,
  saveCv,
} from "../helpers/data.js";

describe("access without login", () => {
  // Routes that require login
  test("should return 401 for GET /api/cv/saved", async () => {
    // Given
    const path = "/api/cv/saved";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/analyses", async () => {
    // Given
    const path = "/api/analyses";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/llm-keys", async () => {
    // Given
    const path = "/api/llm-keys";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/skills", async () => {
    // Given
    const path = "/api/skills";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/github/repositories", async () => {
    // Given
    const path = "/api/github/repositories";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/offers", async () => {
    // Given
    const path = "/api/offers";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/profile", async () => {
    // Given
    const path = "/api/profile";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/positions", async () => {
    // Given
    const path = "/api/positions";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/candidates", async () => {
    // Given
    const path = "/api/candidates";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/invitations", async () => {
    // Given
    const path = "/api/invitations";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });

  test("should return 401 for GET /api/admin/users", async () => {
    // Given
    const path = "/api/admin/users";

    // When
    const response = await guest().get(path);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("AUTH_REQUIRED");
  });
});

describe("access by role", () => {
  // Routes forbidden for a role
  test("should deny candidate GET /api/positions", async () => {
    // Given
    const role = "candidate";
    const path = "/api/positions";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  test("should deny candidate GET /api/candidates", async () => {
    // Given
    const role = "candidate";
    const path = "/api/candidates";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  test("should deny candidate GET /api/admin/users", async () => {
    // Given
    const role = "candidate";
    const path = "/api/admin/users";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  test("should deny employer GET /api/cv/saved", async () => {
    // Given
    const role = "employer";
    const path = "/api/cv/saved";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  test("should deny employer GET /api/analyses", async () => {
    // Given
    const role = "employer";
    const path = "/api/analyses";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  test("should deny employer GET /api/profile", async () => {
    // Given
    const role = "employer";
    const path = "/api/profile";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  test("should deny employer GET /api/admin/users", async () => {
    // Given
    const role = "employer";
    const path = "/api/admin/users";
    const { api } = await createAccount(role);

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("FORBIDDEN");
  });

  // Routes open for the admin
  test("should allow admin GET /api/cv/saved", async () => {
    // Given
    const path = "/api/cv/saved";
    const { api } = await createAccount("admin");

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(200);
  });

  test("should allow admin GET /api/positions", async () => {
    // Given
    const path = "/api/positions";
    const { api } = await createAccount("admin");

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(200);
  });

  test("should allow admin GET /api/admin/users", async () => {
    // Given
    const path = "/api/admin/users";
    const { api } = await createAccount("admin");

    // When
    const response = await api.get(path);

    // Then
    expect(response.status).toBe(200);
  });
});

describe("access to other users' data", () => {
  test("should return 404 for another candidate's CV", async () => {
    // Given
    const owner = await createAccount("candidate");
    const stranger = await createAccount("candidate");
    const cv = await saveCv(owner);

    // When
    const response = await stranger.api.get(`/api/cv/saved/${cv.id}`);

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("CV_NOT_FOUND");
  });

  test("should not delete another candidate's CV", async () => {
    // Given
    const owner = await createAccount("candidate");
    const stranger = await createAccount("candidate");
    const cv = await saveCv(owner);

    // When
    const response = await stranger.api.delete(`/api/cv/saved/${cv.id}`);

    // Then
    expect(response.status).toBe(404);
    await owner.api.get(`/api/cv/saved/${cv.id}`).expect(200);
  });

  test("should return 404 for another candidate's analysis", async () => {
    // Given
    const owner = await createCandidateWithProfile();
    const stranger = await createAccount("candidate");

    // When
    const response = await stranger.api.get(
      `/api/analyses/${owner.analysisId}`,
    );

    // Then
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("ANALYSIS_NOT_FOUND");
  });

  test("should not update another employer's position", async () => {
    // Given
    const owner = await createAccount("employer");
    const stranger = await createAccount("employer");
    const position = await createPosition(owner);

    // When
    const response = await stranger.api
      .put(`/api/positions/${position.id}`)
      .send({ title: "Zmiana", description: "Zmiana" });

    // Then
    expect(response.status).toBe(404);
    const unchanged = await owner.api.get(`/api/positions/${position.id}`);
    expect(unchanged.body.title).toBe("Frontend");
  });
});
