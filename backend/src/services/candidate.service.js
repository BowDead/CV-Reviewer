import { z } from "zod";
import { HttpError } from "../errors/HttpError.js";
import {
  findPublishedCandidate,
  searchCandidates,
} from "../models/candidate.model.js";
import { findApprovedSkillNames } from "../models/skill.model.js";
import { parseId } from "../utils/parse-id.js";
import { parseInput } from "../utils/parse-input.js";
import { SENIORITY_LEVELS } from "./ai/cv-analysis.schema.js";
import { matchOffer } from "./offers/offer-matching.service.js";
import { getPosition } from "./position.service.js";

const MAX_RESULTS = 50;
const MAX_RANKED = 500;
const DEFAULT_MIN_MATCH = 90;

function toIdList(value) {
  if (value === undefined || value === "") {
    return [];
  }
  const parts = Array.isArray(value) ? value : String(value).split(",");
  return parts.map((part) => Number(part));
}

function toNumber(value) {
  if (value === undefined || value === "") {
    return undefined;
  }
  return Number(value);
}

const searchSchema = z.object({
  skills: z.preprocess(
    toIdList,
    z
      .array(z.int("SKILL_NOT_FOUND").positive("SKILL_NOT_FOUND"))
      .max(20, "INVALID_INPUT"),
  ),
  seniority: z
    .enum(SENIORITY_LEVELS, "INVALID_INPUT")
    .or(z.literal(""))
    .optional()
    .transform((value) => value || null),
  location: z
    .string("INVALID_INPUT")
    .trim()
    .max(100, "INVALID_INPUT")
    .optional()
    .transform((value) => value || null),
  positionId: z
    .string("POSITION_NOT_FOUND")
    .optional()
    .transform((value) => value || null),
  minMatch: z.preprocess(
    toNumber,
    z
      .int("INVALID_INPUT")
      .min(0, "INVALID_INPUT")
      .max(100, "INVALID_INPUT")
      .default(DEFAULT_MIN_MATCH),
  ),
  hideInvited: z
    .enum(["true", "false"], "INVALID_INPUT")
    .optional()
    .transform((value) => value !== "false"),
});

async function buildRequirements(employerId, skillIds, positionId) {
  const filterSkills = await findApprovedSkillNames(skillIds);
  if (filterSkills.length !== skillIds.length) {
    throw new HttpError(400, "SKILL_NOT_FOUND");
  }
  const required = new Set(filterSkills);
  const niceToHave = new Set();
  if (positionId) {
    const position = await getPosition(employerId, positionId);
    for (const skill of position.skills) {
      (skill.isRequired ? required : niceToHave).add(skill.name);
    }
  }
  return {
    requiredSkills: [...required],
    niceToHaveSkills: [...niceToHave].filter((name) => !required.has(name)),
  };
}

function rankCandidates(candidates, requirements, minMatch) {
  return candidates
    .map((candidate) => ({
      ...candidate,
      match: matchOffer(
        requirements,
        new Set(candidate.skills.map((skill) => skill.name.toLowerCase())),
      ),
    }))
    .filter((candidate) => candidate.match.score >= minMatch)
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, MAX_RESULTS);
}

export async function findCandidates(employerId, input) {
  const { skills, seniority, location, positionId, minMatch, hideInvited } =
    parseInput(searchSchema, input);
  const requirements = await buildRequirements(
    employerId,
    [...new Set(skills)],
    positionId,
  );
  const filters = {
    seniority,
    location,
    excludeInvitedBy: hideInvited ? employerId : null,
    positionId,
  };

  if (
    requirements.requiredSkills.length === 0 &&
    requirements.niceToHaveSkills.length === 0
  ) {
    return searchCandidates({ ...filters, limit: MAX_RESULTS });
  }
  const candidates = await searchCandidates({ ...filters, limit: MAX_RANKED });
  return rankCandidates(candidates, requirements, minMatch);
}

export async function getCandidate(candidateId) {
  parseId(candidateId, "CANDIDATE_NOT_FOUND");
  const candidate = await findPublishedCandidate(candidateId);
  if (!candidate) {
    throw new HttpError(404, "CANDIDATE_NOT_FOUND");
  }
  return candidate;
}
