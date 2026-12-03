import { useSearchParams } from "react-router";
import { DEFAULT_MIN_MATCH } from "../constants";
import { CandidateFilters } from "./CandidateFilters";
import { CandidateResults } from "./CandidateResults";
import styles from "./Candidates.module.scss";

function readMinMatch(searchParams) {
  const value = Number(searchParams.get("minMatch"));
  return searchParams.has("minMatch") && Number.isInteger(value)
    ? value
    : DEFAULT_MIN_MATCH;
}

function readFilters(searchParams) {
  return {
    positionId: searchParams.get("positionId") ?? "",
    seniority: searchParams.get("seniority") ?? "",
    location: searchParams.get("location") ?? "",
    skillIds: (searchParams.get("skills") ?? "")
      .split(",")
      .filter(Boolean)
      .map(Number),
    minMatch: readMinMatch(searchParams),
    hideInvited: searchParams.get("hideInvited") !== "false",
  };
}

function toSearchParams(filters) {
  const params = {};
  if (filters.positionId) params.positionId = filters.positionId;
  if (filters.seniority) params.seniority = filters.seniority;
  if (filters.location.trim()) params.location = filters.location.trim();
  if (filters.skillIds.length > 0) params.skills = filters.skillIds.join(",");
  if (filters.minMatch !== DEFAULT_MIN_MATCH) {
    params.minMatch = String(filters.minMatch);
  }
  if (!filters.hideInvited) params.hideInvited = "false";
  return params;
}

export function CandidatesPanel({ positions, renderActions }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.toString();
  const filters = readFilters(searchParams);
  const ranked = Boolean(filters.positionId) || filters.skillIds.length > 0;

  return (
    <div className={styles.panel}>
      <CandidateFilters
        key={query}
        positions={positions}
        initial={filters}
        onSearch={(next) => setSearchParams(toSearchParams(next))}
      />
      <CandidateResults
        key={`results-${query}`}
        query={query}
        ranked={ranked}
        minMatch={filters.minMatch}
        renderActions={renderActions}
      />
    </div>
  );
}
