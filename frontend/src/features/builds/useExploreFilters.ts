import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { GameVersion } from "../../shared/types";
import {
  clearExploreFilters, PUBLIC_PATCH_PREFERENCE, PUBLIC_SORT_PREFERENCE, readPreference,
  resolveGameVersion, resolvePage, resolveSort, updateExploreParams,
} from "./exploreFilters";

export function useExploreFilters(mine: boolean, versions: GameVersion[] | undefined) {
  const [urlParams, setUrlParams] = useSearchParams();
  const query = urlParams.get("search") ?? "";
  const [search, setSearch] = useState(query);
  const page = resolvePage(urlParams.get("page"));
  const sort = resolveSort(urlParams.get("sort"), mine ? null : readPreference(PUBLIC_SORT_PREFERENCE), mine);
  const requestedVersion = urlParams.get("gameVersionId") ?? "";
  const savedVersion = mine ? null : readPreference(PUBLIC_PATCH_PREFERENCE);
  const gameVersion = resolveGameVersion(requestedVersion, savedVersion, versions?.map(v => v.id), mine);
  const visibilityParam = urlParams.get("visibility");
  const visibility = visibilityParam === "PUBLIC" || visibilityParam === "PRIVATE" ? visibilityParam : "ALL";

  useEffect(() => setSearch(query), [query]);

  useEffect(() => {
    const next = new URLSearchParams(urlParams);
    if (next.get("sort") !== sort) next.set("sort", sort);
    if (next.get("page") && page === 0) next.delete("page");
    if (versions && (requestedVersion || savedVersion) && !gameVersion) next.delete("gameVersionId");
    if (gameVersion && !requestedVersion) next.set("gameVersionId", gameVersion);
    if (next.toString() !== urlParams.toString()) setUrlParams(next, { replace: true });
  }, [gameVersion, page, requestedVersion, savedVersion, setUrlParams, sort, urlParams, versions]);

  function savePreference(key: string, value: string) {
    if (mine) return;
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {
      return;
    }
  }

  function updateFilters(changes: Record<string, string>) {
    if ("gameVersionId" in changes) savePreference(PUBLIC_PATCH_PREFERENCE, changes.gameVersionId);
    if ("sort" in changes) savePreference(PUBLIC_SORT_PREFERENCE, changes.sort);
    if ("search" in changes) setSearch(changes.search);
    setUrlParams(updateExploreParams(urlParams, changes));
  }

  function clearFilters() {
    setSearch("");
    savePreference(PUBLIC_PATCH_PREFERENCE, "");
    setUrlParams(clearExploreFilters(urlParams));
  }

  function goToPage(index: number) {
    setUrlParams(updateExploreParams(urlParams, { page: String(index) }, false));
  }

  return { urlParams, query, search, setSearch, page, sort, gameVersion, visibility, updateFilters, clearFilters, goToPage };
}
