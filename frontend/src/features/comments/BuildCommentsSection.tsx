import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/auth";
import { api, json } from "../../shared/api/api";
import { useLoad } from "../../shared/hooks/useLoad";
import { ErrorNotice } from "../../shared/ui/ErrorNotice";
import { date } from "../../shared/lib/format";
import { COMMENT_PAGE_SIZE, hasNextCommentPage, lastCommentPage } from "./commentPagination";
import type { CommentPage } from "../../shared/types";

export function BuildCommentsSection({ buildId, busy, act }: {
  buildId: string; busy: boolean;
  act: (task: () => Promise<void>, reportError?: (message: string) => void) => Promise<void>;
}) {
  const { user } = useAuth();
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(0);
  const path = `/builds/${buildId}/comments`;
  const pagePath = (index: number) => `${path}?page=${index}&size=${COMMENT_PAGE_SIZE}`;
  const comments = useLoad<CommentPage>(pagePath(page), revision);
  const [text, setText] = useState("");
  const [commentError, setCommentError] = useState("");

  function showUpdatedPage(index: number) {
    if (index === page) setRevision(current => current + 1);
    else setPage(index);
  }

  async function postComment() {
    await api(path, json("POST", { text }));
    setText(current => current === text ? "" : current);
    const updated = await api<CommentPage>(pagePath(0));
    showUpdatedPage(lastCommentPage(updated.total, updated.size));
  }

  async function deleteComment(id: string) {
    const current = comments.data;
    if (!current) return;
    await api(`/comments/${id}`, json("DELETE"));
    const last = lastCommentPage(Math.max(0, current.total - 1), current.size);
    showUpdatedPage(Math.min(page, last));
  }

  return (
    <section className="panel comments">
      <h2>Comments</h2>
      <ErrorNotice message={comments.error} />
      {user ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act(postComment, setCommentError);
          }}
        >
          <label>
            Join the conversation
            <textarea
              required
              maxLength={2000}
              rows={3}
              value={text}
              aria-describedby={commentError ? "comment-error" : undefined}
              onChange={(e) => {
                setText(e.target.value);
                setCommentError("");
              }}
              placeholder="Share your thoughts on this setup…"
            />
          </label>
          <div id="comment-error">
            <ErrorNotice message={commentError} />
          </div>
          <button className="primary" disabled={busy || !text.trim()}>
            Post comment
          </button>
        </form>
      ) : (
        <p>
          <Link to="/login" state={{ from: `/builds/${buildId}` }}>
            Log in
          </Link>{" "}
          to join the conversation.
        </p>
      )}
      {comments.loading && <p role="status">Loading comments…</p>}
      {comments.data?.items.length === 0 && (
        <p className="muted">No comments on this page yet.</p>
      )}
      {comments.data?.items.map((c) => (
        <article className="comment" key={c.id}>
          <div className="comment-meta">
            <strong>@{c.author}</strong>
            <time>{date(c.createdAt)}</time>
            {user?.id === c.authorId && (
              <button
                className="text-button"
                disabled={busy}
                onClick={() => act(() => deleteComment(c.id))}
              >
                Delete
              </button>
            )}
          </div>
          <p className="prose">{c.text}</p>
        </article>
      ))}
      {comments.data &&
        (comments.data.page > 0 || hasNextCommentPage(comments.data)) && (
        <div className="pagination">
          <button
            disabled={busy || comments.data.page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span>Page {comments.data.page + 1}</span>
          <button
            disabled={busy || !hasNextCommentPage(comments.data)}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
        )}
    </section>
  );
}
