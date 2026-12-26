import { useCallback, useEffect, useRef, useState } from "react";
import { api, currentSessionGeneration, json } from "../../shared/api/api";
import type { BuildDraft } from "../../shared/types";
import { useCollection, type CollectionExclusions } from "../collection/Collection";
import { applyRecommendation, recommendationIdentity } from "./recommendation";
import type {
  RecommendationCatalog,
  RecommendationRequest,
  RecommendationResult,
  RecommendationSelection,
} from "./recommendation";

interface Proposal {
  request: RecommendationRequest;
  identity: string;
  context: string;
  session: number;
  configuration: string;
  revision: number;
  collectionIdentity: string;
}

interface RecommendationState {
  busy: boolean;
  error: string;
  result: RecommendationResult | null;
}

const idle: RecommendationState = { busy: false, error: "", result: null };

function hasUnavailableItems(
  selection: RecommendationSelection,
  catalog: RecommendationCatalog,
  exclusions: CollectionExclusions,
): boolean {
  if (selection.racerId && exclusions.racers.includes(selection.racerId)) return true;
  if (selection.gadgetIds.some(id => exclusions.gadgets.includes(id))) return true;

  const partIds = [selection.frontPartId, selection.rearPartId, selection.tirePartId];
  return partIds.some(id => {
    if (!id) return false;
    const part = catalog.parts.find(part => part.id === id);
    return !part || exclusions.machines.includes(part.sourceMachineId);
  });
}

export function useBuildRecommendation(
  draft: BuildDraft,
  locks: RecommendationSelection,
  context: string,
  catalog: RecommendationCatalog,
  onApply: (draft: BuildDraft) => void,
  configuration = "",
  referenceIdentity?: string,
) {
  const collection = useCollection();
  const editor = { draft, locks, context, catalog, onApply, configuration, collection };
  const live = useRef(editor);
  live.current = editor;

  const [state, setState] = useState(idle);
  const active = useRef<AbortController | null>(null);
  const applying = useRef(false);
  const proposal = useRef<Proposal | null>(null);

  const discard = useCallback(() => {
    active.current?.abort();
    active.current = null;
    proposal.current = null;
    applying.current = false;
  }, []);

  const cancel = useCallback(() => {
    discard();
    setState(idle);
  }, [discard]);

  useEffect(() => {
    cancel();
    return discard;
  }, [context, configuration, cancel, discard]);

  function applyBlockReason(snapshot: Proposal): string {
    const { context, configuration, draft, locks, collection } = live.current;
    if (snapshot.context !== context || snapshot.session !== currentSessionGeneration()
        || snapshot.collectionIdentity !== collection.identity)
      return "This proposal belongs to an earlier editor session. Calculate again.";
    if (snapshot.configuration !== configuration)
      return "Recommendation settings changed. Calculate again.";
    if (snapshot.identity !== recommendationIdentity(draft, locks))
      return "The draft or locks changed; this proposal is stale. Close and reopen recommendations.";
    if (snapshot.revision !== collection.revision)
      return "Collection settings changed. Calculate again with the items you own now.";
    if (collection.busy)
      return "Your collection update is still being saved. Wait before applying.";
    if (collection.status !== "ready" && collection.status !== "loading")
      return "Your collection could not be checked. Retry loading it before applying.";
    return "";
  }

  function requireApplicable(snapshot: Proposal) {
    const blocker = applyBlockReason(snapshot);
    if (blocker) throw new Error(blocker);
  }

  async function calculate(request: RecommendationRequest) {
    if (active.current || applying.current) return;
    if (collection.status !== "ready" || collection.busy) {
      setState({ ...idle, error: "Load your collection successfully before calculating a recommendation." });
      return;
    }
    const identity = recommendationIdentity(live.current.draft, live.current.locks);
    if (referenceIdentity && referenceIdentity !== identity) {
      setState({ ...idle, error: "The draft or locks changed. Close and reopen recommendations to use your current setup." });
      return;
    }

    const snapshot: Proposal = {
      request,
      identity,
      context: live.current.context,
      session: currentSessionGeneration(),
      configuration,
      revision: collection.revision,
      collectionIdentity: collection.identity,
    };
    const controller = new AbortController();
    active.current = controller;
    proposal.current = null;
    setState({ ...idle, busy: true });

    function finish(result: RecommendationResult | null, error = "") {
      if (active.current !== controller) return;
      active.current = null;
      if (controller.signal.aborted || snapshot.context !== live.current.context
          || snapshot.session !== currentSessionGeneration() || snapshot.configuration !== live.current.configuration) {
        setState({ ...idle, error: "Your editor session changed. Calculate again." });
        return;
      }
      if (result) proposal.current = snapshot;
      setState({ busy: false, error, result });
    }

    try {
      const result = await api<RecommendationResult>("/build-recommendations", {
        ...json("POST", request),
        signal: controller.signal,
      });
      finish(result);
    } catch (error) {
      finish(null, error instanceof Error ? error.message : String(error));
    }
  }

  async function apply(): Promise<boolean> {
    const snapshot = proposal.current;
    const { result } = state;
    if (!snapshot || !result || state.busy || applying.current) return false;
    applying.current = true;
    try {
      requireApplicable(snapshot);
      setState(current => ({ ...current, busy: true }));
      const refreshed = await live.current.collection.refresh();
      if (proposal.current !== snapshot) return false;
      requireApplicable(snapshot);

      if (snapshot.revision !== refreshed.revision || snapshot.collectionIdentity !== refreshed.identity)
        throw new Error("Collection settings changed. Calculate again.");
      if (!result.selection) throw new Error("No recommendation to apply.");

      const { draft, locks, catalog, onApply } = live.current;
      if (hasUnavailableItems(result.selection, catalog, refreshed.data))
        throw new Error("This recommendation contains items you no longer own. Calculate again.");

      onApply(applyRecommendation(draft, locks, snapshot.identity, snapshot.request, result, catalog));
      cancel();
      return true;
    } catch (error) {
      if (proposal.current === snapshot) {
        setState(current => ({ ...current, busy: false, error: (error as Error).message }));
      }
      return false;
    } finally {
      if (proposal.current === snapshot) applying.current = false;
    }
  }

  const applyBlocker = proposal.current ? applyBlockReason(proposal.current) : "";
  return { ...state, applyBlocker, calculate, cancel, apply };
}
