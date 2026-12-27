import { useEffect, useRef, useState } from "react";
import { SaveBuildButton } from "../features/saved-builds/SavedBuilds";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, ApiError, currentSessionGeneration, json } from "../shared/api/api";
import { useAuth } from "../features/auth/auth";
import { BuildVotePanel } from "../features/builds/BuildVotePanel";
import { BuildSetup } from "../features/builds/BuildSetup";
import { BuildCommentsSection } from "../features/comments/BuildCommentsSection";
import { CollectionArtwork as Artwork } from "../features/collection/CollectionArtwork";
import { buildDetailsOrigin } from "../features/builds/buildNavigation";
import { BuildGadgetIcon, patchAge } from "../features/builds/BuildCard";
import { date } from "../shared/lib/format";
import { ErrorNotice } from "../shared/ui/ErrorNotice";
import { MachineSetup } from "../features/builds/MachineSetup";
import { MissingItems } from "../features/collection/Collection";
import { RacingTypeBadge } from "../shared/ui/RacingTypeBadge";
import { BuildStats } from "../features/stats/BaseStats";
import { ScenarioPreview, scenarioSelection } from "../features/stats/ScenarioPreview";
import { savedBuildSetupIssues } from "../features/builds/buildForm";
import { formatBuildForSharing } from "../features/builds/buildSharing";
import { persistedStatsPath } from "../features/stats/stats";
import { useLoad } from "../shared/hooks/useLoad";
import type { Build, BuildStatsResult, GadgetRulesCatalog, ScenarioRulesCatalog, GameVersion, Vote } from "../shared/types";

export function BuildDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  return <BuildDetailsContent key={`${id}:${user?.id ?? "anonymous"}:${currentSessionGeneration()}`} />;
}

function BuildDetailsContent() {
  const { id } = useParams();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const origin = buildDetailsOrigin(location.state?.from);
  const build = useLoad<Build>(`/builds/${id}`);
  const stats = useLoad<BuildStatsResult>(build.data ? persistedStatsPath(build.data) : "");
  const versions = useLoad<GameVersion[]>("/game-versions");
  const gadgetRules = useLoad<GadgetRulesCatalog>("/stats/gadget-rules");
  const scenarioRules = useLoad<ScenarioRulesCatalog>("/stats/scenario-rules");
  const [vote, setVote] = useState<Vote>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(!!location.state?.confirmDelete);
  const [unavailable, setUnavailable] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    setVote(undefined);
    if (!user || !build.data || build.data.visibility === "PRIVATE") return;
    const controller = new AbortController();
    api<Vote>(`/builds/${id}/vote`, { signal: controller.signal })
      .then(setVote)
      .catch((e) => {
        if (!controller.signal.aborted) {
          if (e instanceof ApiError && e.status === 404) setUnavailable(true);
          else setError(e.message);
        }
      });
    return () => controller.abort();
  }, [id, user, build.data]);

  async function act(task: () => Promise<void>, reportError: (message: string) => void = setError) {
    setBusy(true);
    reportError("");
    try {
      await task();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setUnavailable(true);
      else reportError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function toggleVote(value: 1 | -1) {
    return act(async () => {
      const request = vote?.myVote === value ? json("DELETE") : json("PUT", { value });
      setVote(await api<Vote>(`/builds/${id}/vote`, request));
    });
  }

  async function deleteBuild() {
    await api(`/builds/${id}`, json("DELETE"));
    if (mounted.current) navigate("/my-builds");
  }

  const b = build.data;
  if (unavailable) return <ErrorNotice message="This build is no longer available." />;
  if (!b)
    return (
      <>
        <ErrorNotice message={build.error} />
        {build.loading && <p role="status">Loading build…</p>}
      </>
    );
  const privateBuild = b.visibility === "PRIVATE";
  const setupIssues = savedBuildSetupIssues(b);
  const versionAge = patchAge(b.gameVersion, versions.data || []);

  async function copySetup(shareBuild: Build) {
    const shareVoteSummary = vote ?? shareBuild;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard is unavailable");
      const shareStats = await api<BuildStatsResult>(persistedStatsPath(shareBuild)).catch(() => undefined);
      if (!mounted.current) return;
      await navigator.clipboard.writeText(formatBuildForSharing({
        ...shareBuild,
        upvotes: shareVoteSummary.upvotes,
        downvotes: shareVoteSummary.downvotes,
      }, window.location.href, shareStats));
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
    window.setTimeout(() => setCopyStatus("idle"), 2500);
  }

  return (
    <div className="build-details">
      <ErrorNotice message={error} />
      <div className="detail-heading">
        <div>
          <div className="detail-context">
            <div className="eyebrow accent">{privateBuild ? "PRIVATE BUILD" : "COMMUNITY BUILD"}</div>
            <Link className="detail-back" to={origin}>
              ← {origin.startsWith("/saved-builds") ? "Saved Builds" : origin.startsWith("/my-builds") ? "My builds" : "Explore builds"}
            </Link>
          </div>
          <h1>{b.title}</h1>
          {privateBuild && <p><span className="visibility-badge">🔒 Private</span> Only you can see this build.</p>}
          <MissingItems build={b} />
          <p>
            by <strong>@{b.author.username}</strong>{" "}
            <span className="muted">· {privateBuild ? "Created" : "Published"} {date(privateBuild ? b.createdAt : b.firstPublishedAt ?? b.createdAt)}</span>
          </p>
          {b.remixedFrom && (
            <p className="muted">
              Remixed from <Link to={`/builds/${b.remixedFrom.id}`}>{b.remixedFrom.title}</Link>
            </p>
          )}
          {setupIssues.length > 0 && <div className="invalid-setup-notice" role="note">
            <strong>INVALID SETUP</strong>
            <span>{setupIssues.join(" ")}</span>
          </div>}
        </div>
        <div className="actions">
          {!privateBuild && <SaveBuildButton build={b} />}
          {user ? (
            <Link className="button" to={`/builds/new?remixFrom=${encodeURIComponent(b.id)}`}>
              Remix this build
            </Link>
          ) : (
            <Link className="button" to="/login" state={{ from: `/builds/${b.id}` }}>
              Log in to remix
            </Link>
          )}
          <Link className="button" to={`/compare?left=${encodeURIComponent(b.id)}`}>
            Compare
          </Link>
          {!privateBuild && <button onClick={() => copySetup(b)}>
            {copyStatus === "copied" ? "✓ Copied" : copyStatus === "error" ? "Could not copy setup" : "Copy setup"}
          </button>}
          {user?.id === b.author.id && (
            <>
              <Link className="button" to={`/builds/${id}/edit`}>
                Edit build
              </Link>
              <Link className="button" to={`/builds/${id}/edit#visibility`}>
                {privateBuild ? "Publish build" : "Make private"}
              </Link>
              <button className="danger" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            </>
          )}
          <span className="sr-only" aria-live="polite">
            {copyStatus === "copied" ? "Setup copied to clipboard" : copyStatus === "error" ? "Could not copy setup" : ""}
          </span>
        </div>
      </div>
      {confirmDelete && (
        <div className="confirm panel" role="alert">
          <p>Delete this build and all its votes and comments?</p>
          <button
            className="danger"
            disabled={busy}
            onClick={() => act(deleteBuild)}
          >
            Yes, delete build
          </button>{" "}
          <button onClick={() => setConfirmDelete(false)}>Cancel</button>
        </div>
      )}
      <div className="detail-grid">
        <div>
          <div className="loadout detail-loadout">
            <section className="panel loadout-item racer-loadout">
              <div className="racer-banner">
                <Artwork item={b.racer} portrait />
                <div className="racer-identity">
                  <div className="racer-nameplate">
                    <div className="eyebrow">RACER</div>
                    <h2>{b.racer.name}</h2>
                  </div>
                  <RacingTypeBadge kind="racer" type={b.racer.racingType} className="type-badge inline" />
                </div>
              </div>
              <div className="racer-build-summary">
                <div className="hero-details">
                  <BuildVotePanel build={b} vote={vote} busy={busy} onVote={toggleVote} />
                  <div className="hero-stats">
                    <BuildStats build={b} loadedResult={stats} />
                    <ScenarioPreview selections={[{ label: b.title, selection: scenarioSelection(b) }]} />
                  </div>
                  <div className="hero-context">
                    <section className="hero-gadgets" aria-label="Selected gadgets">
                      <div className="eyebrow">GADGETS</div>
                      <div className="tags">
                        {b.gadgets.map((g, i) => (
                          <BuildGadgetIcon key={`${g.id}-${i}`} gadget={g} passive={stats.data?.passive}
                            rules={gadgetRules.data} scenarios={scenarioRules.data} />
                        ))}
                        {b.gadgets.length === 0 && <span>No gadgets</span>}
                      </div>
                    </section>
                    <section className="hero-machine-setup" aria-label="Machine setup">
                      <MachineSetup build={b} compact />
                    </section>
                  </div>
                  <section className="hero-build-info" aria-label="Build information">
                    <div className="eyebrow">BUILD INFO</div>
                    {b.gameVersion ? (
                      <>
                        <p className="build-version-row">
                          <span className={`detail-version patch-${versionAge}`}>Ver. {b.gameVersion.version}</span>
                          <span className="muted">Released {date(`${b.gameVersion.releasedAt}T00:00:00`)}</span>
                        </p>
                        {versionAge === "latest" && <p className="patch-status">Latest known patch</p>}
                        {versionAge === "older" && (
                          <p className="older-patch-notice">Built for an older patch. Behavior may differ in newer versions.</p>
                        )}
                      </>
                    ) : (
                      <p className="build-version-row">
                        <span className="detail-version patch-unspecified">Patch unspecified</span>
                      </p>
                    )}
                  </section>
                </div>
              </div>
            </section>
          </div>
          <BuildSetup build={b} />
          {privateBuild ? <p className="panel">Comments are unavailable while this build is private.</p>
            : <BuildCommentsSection buildId={b.id} busy={busy} act={act} />}
        </div>
      </div>
    </div>
  );
}
