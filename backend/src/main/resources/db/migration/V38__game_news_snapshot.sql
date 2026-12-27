CREATE TABLE game_news_snapshot (
    app_id integer PRIMARY KEY,
    saved_at timestamptz NOT NULL,
    items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) BETWEEN 1 AND 5)
);
