import { Link } from "react-router-dom";
import { countLabel } from "../../shared/lib/format";
import type { Build, Vote } from "../../shared/types";
import { useAuth } from "../auth/auth";
import { BestRatedHelp } from "./BestRatedHelp";

export function BuildVotePanel({ build, vote, busy, onVote }: {
  build: Build;
  vote?: Vote;
  busy: boolean;
  onVote: (value: 1 | -1) => void;
}) {
  const { user } = useAuth();
  if (build.visibility === "PRIVATE") {
    return (
      <section className="vote-panel">
        <p>Community activity is hidden while this build is private.</p>
      </section>
    );
  }

  const { score, upvotes, downvotes } = vote ?? build;
  return (
    <section className="vote-panel" aria-label="Community score and voting">
      <div className="eyebrow score-heading">
        COMMUNITY SCORE
        <BestRatedHelp />
      </div>
      <strong className="big-score" aria-live="polite">{score}</strong>
      <p className="muted vote-summary" aria-live="polite"
        aria-label={`Vote breakdown: ${countLabel(upvotes, "upvote")}, ${countLabel(downvotes, "downvote")}`}>
        <span className="upvote-count">↑ {upvotes}</span>
        <span aria-hidden="true"> · </span>
        <span className="downvote-count">↓ {downvotes}</span>
      </p>
      <div className="vote-buttons">
        {([1, -1] as const).map(value => {
          const selected = vote?.myVote === value;
          const action = value === 1 ? "upvote-action" : "downvote-action";
          return (
            <button key={value} className={selected ? `${action} selected` : action}
              aria-pressed={selected} disabled={!user || busy || !vote}
              onClick={() => onVote(value)}>
              {value === 1 ? "↑ Upvote" : "↓ Downvote"}
            </button>
          );
        })}
      </div>
      {user ? (
        <p className="muted">Click your active vote to remove it.</p>
      ) : (
        <p><Link to="/login" state={{ from: `/builds/${build.id}` }}>Log in</Link> to vote.</p>
      )}
      <div className="score-description">
        <div className="eyebrow">BUILD NOTE</div>
        <p>{build.description || "No description provided."}</p>
        {build.description && <a href="#build-setup">Read full setup</a>}
      </div>
    </section>
  );
}
