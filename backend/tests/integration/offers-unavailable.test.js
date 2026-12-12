import { describe, expect, test } from "vitest";
import { createCandidateWithProfile } from "../helpers/data.js";
import { stubSolidJobs, stubSolidJobsError } from "../helpers/network.js";

describe("unavailable offers service", () => {
  test("should recover after Solid.Jobs comes back", async () => {
    // Given
    const candidate = await createCandidateWithProfile();
    stubSolidJobsError(500);

    // Given & When
    const failed = await candidate.api.get("/api/offers");
    stubSolidJobs([]);
    const restored = await candidate.api.get("/api/offers");

    // Then
    expect(failed.status).toBe(502);
    expect(failed.body.error).toBe("SOLIDJOBS_ERROR");
    expect(restored.status).toBe(200);
    expect(restored.body.offers).toEqual([]);
  });
});
