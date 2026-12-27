"use client";

import { useState } from "react";

type Comment = {
  name: string;
  time: string;
  text: string;
};

export default function WatchActions({
  channel,
  comments,
  description,
}: {
  channel: string;
  comments: Comment[];
  description: string;
}) {
  const [subscribed, setSubscribed] = useState(false);
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [comment, setComment] = useState("");
  const [commentList, setCommentList] = useState(comments);

  return (
    <>
      <div className="watch-channel-row">
        <div className="watch-channel">
          <span className="watch-channel-avatar">{channel.charAt(0)}</span>
          <div>
            <strong>{channel}</strong>
            <p>248K subscribers</p>
          </div>
        </div>
        <button
          className={`subscribe-button${subscribed ? " subscribed" : ""}`}
          type="button"
          onClick={() => setSubscribed((value) => !value)}
        >
          {subscribed ? "Subscribed" : "Subscribe"}
        </button>
      </div>

      <div className="reaction-row" aria-label="Video reactions">
        <button
          className={`reaction-button${liked ? " active" : ""}`}
          type="button"
          aria-pressed={liked}
          onClick={() => {
            setLiked((value) => !value);
            if (!liked) setDisliked(false);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 10v10H3V10h4zm2 10V9l4-6c1 0 2 1 2 3v3h5a2 2 0 0 1 2 2l-2 7a2 2 0 0 1-2 2H9z" />
          </svg>
          {liked ? "1.2K" : "1.1K"}
        </button>
        <button
          className={`reaction-button${disliked ? " active" : ""}`}
          type="button"
          aria-pressed={disliked}
          onClick={() => {
            setDisliked((value) => !value);
            if (!disliked) setLiked(false);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 14V4H3v10h4zm2-10v11l4 6c1 0 2-1 2-3v-3h5a2 2 0 0 0 2-2l-2-7a2 2 0 0 0-2-2H9z" />
          </svg>
          Dislike
        </button>
      </div>

      <section className="video-description" aria-label="Video description">
        <strong>About this video</strong>
        <p>{description}</p>
      </section>

      <section className="comments-section" aria-labelledby="comments-heading">
        <h2 id="comments-heading">{commentList.length} Comments</h2>
        <form
          className="comment-form"
          onSubmit={(event) => {
            event.preventDefault();
            const text = comment.trim();
            if (!text) return;
            setCommentList((current) => [
              { name: "You", time: "Just now", text },
              ...current,
            ]);
            setComment("");
          }}
        >
          <span className="comment-avatar">Y</span>
          <input
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Add a comment..."
            aria-label="Add a comment"
          />
        </form>
        <div className="comment-list">
          {commentList.map((item, index) => (
            <article className="comment" key={`${item.name}-${index}`}>
              <span className="comment-avatar">{item.name.charAt(0)}</span>
              <div>
                <div className="comment-meta">
                  <strong>{item.name}</strong>
                  <span>{item.time}</span>
                </div>
                <p>{item.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
