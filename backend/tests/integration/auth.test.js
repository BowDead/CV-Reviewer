import { describe, expect, test } from "vitest";
import { createAccount, guest } from "../helpers/accounts.js";
import { selectRows } from "../helpers/database.js";

const ACCOUNT = {
  email: "anna@example.com",
  password: "Haslo12345",
  role: "candidate",
};

function register(changes = {}) {
  return guest()
    .post("/api/auth/register")
    .send({ ...ACCOUNT, ...changes });
}

describe("registration", () => {
  // Valid and duplicate registration
  test("should return 201 and an HttpOnly session cookie", async () => {
    // Given
    const account = { ...ACCOUNT };

    // When
    const response = await guest().post("/api/auth/register").send(account);

    // Then
    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      email: account.email,
      role: "candidate",
    });
    expect(response.headers["set-cookie"][0]).toMatch(
      /^cvr_session=.+HttpOnly; SameSite=Lax/,
    );
  });

  test("should store only the password hash", async () => {
    // Given
    const account = { ...ACCOUNT };

    // When
    const response = await guest().post("/api/auth/register").send(account);

    // Then
    const [row] = await selectRows("SELECT password_hash FROM users");
    expect(row.password_hash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(response.body)).not.toContain(row.password_hash);
  });

  test("should return 409 for a taken email in any case", async () => {
    // Given
    await register();

    // When
    const response = await guest()
      .post("/api/auth/register")
      .send({ ...ACCOUNT, email: "ANNA@example.com" });

    // Then
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("EMAIL_TAKEN");
  });

  // Invalid registration data
  test("should return 400 for an invalid email", async () => {
    // Given
    const changes = { email: "anna" };
    const code = "EMAIL_INVALID";

    // When
    const response = await guest()
      .post("/api/auth/register")
      .send({ ...ACCOUNT, ...changes });

    // Then
    expect(response.status).toBe(400);
    expect(response.body.error).toBe(code);
    expect(await selectRows("SELECT id FROM users")).toHaveLength(0);
  });

  test("should return 400 for a short password", async () => {
    // Given
    const changes = { password: "krotkie" };
    const code = "PASSWORD_TOO_SHORT";

    // When
    const response = await guest()
      .post("/api/auth/register")
      .send({ ...ACCOUNT, ...changes });

    // Then
    expect(response.status).toBe(400);
    expect(response.body.error).toBe(code);
    expect(await selectRows("SELECT id FROM users")).toHaveLength(0);
  });

  test("should return 400 for the admin role", async () => {
    // Given
    const changes = { role: "admin" };
    const code = "ROLE_INVALID";

    // When
    const response = await guest()
      .post("/api/auth/register")
      .send({ ...ACCOUNT, ...changes });

    // Then
    expect(response.status).toBe(400);
    expect(response.body.error).toBe(code);
    expect(await selectRows("SELECT id FROM users")).toHaveLength(0);
  });
});

describe("login", () => {
  test("should return 200 and the user for valid data", async () => {
    // Given
    await register();

    // When
    const response = await guest()
      .post("/api/auth/login")
      .send({ email: ACCOUNT.email, password: ACCOUNT.password });

    // Then
    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(ACCOUNT.email);
  });

  test("should return one 401 for wrong password or email", async () => {
    // Given
    await register();

    // When
    const wrongPassword = await guest()
      .post("/api/auth/login")
      .send({ email: ACCOUNT.email, password: "InneHaslo1" });
    const unknownEmail = await guest()
      .post("/api/auth/login")
      .send({ email: "nikt@example.com", password: ACCOUNT.password });

    // Then
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  test("should return 403 for a blocked account", async () => {
    // Given
    await register();
    await selectRows("UPDATE users SET is_blocked = true");

    // When
    const response = await guest()
      .post("/api/auth/login")
      .send({ email: ACCOUNT.email, password: ACCOUNT.password });

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("ACCOUNT_BLOCKED");
  });
});

describe("session", () => {
  // Logged in user
  test("should return the logged in user's email and role", async () => {
    // Given
    const { api, email } = await createAccount("employer");

    // When
    const response = await api.get("/api/auth/me");

    // Then
    expect(response.body.user).toMatchObject({ email, role: "employer" });
  });

  test("should clear the session cookie on logout", async () => {
    // Given
    const { api } = await createAccount("candidate");

    // When
    const response = await api.post("/api/auth/logout");

    // Then
    expect(response.status).toBe(204);
    expect(response.headers["set-cookie"][0]).toMatch(/^cvr_session=;/);
  });

  // Missing or forged session
  test("should return 401 without a session cookie", async () => {
    // Given
    const cookie = "";
    const code = "AUTH_REQUIRED";

    // When
    const response = await guest().get("/api/auth/me").set("Cookie", cookie);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe(code);
  });

  test("should return 401 for a forged session cookie", async () => {
    // Given
    const cookie = "cvr_session=abc.def.ghi";
    const code = "SESSION_EXPIRED";

    // When
    const response = await guest().get("/api/auth/me").set("Cookie", cookie);

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe(code);
  });

  // Account changed after login
  test("should return 403 when blocked after login", async () => {
    // Given
    const { api, id } = await createAccount("candidate");
    await selectRows("UPDATE users SET is_blocked = true WHERE id = $1", [id]);

    // When
    const response = await api.get("/api/auth/me");

    // Then
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("ACCOUNT_BLOCKED");
  });

  test("should return 401 when deleted after login", async () => {
    // Given
    const { api, id } = await createAccount("candidate");
    await selectRows("DELETE FROM users WHERE id = $1", [id]);

    // When
    const response = await api.get("/api/auth/me");

    // Then
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("SESSION_EXPIRED");
  });
});
