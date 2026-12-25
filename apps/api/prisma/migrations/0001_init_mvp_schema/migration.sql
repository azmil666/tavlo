-- CreateTable: users
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "display_name" VARCHAR(100),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable: sessions
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable: workspaces
CREATE TABLE "workspaces" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL DEFAULT 'Personal Workspace',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable: pages
CREATE TABLE "pages" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "parent_page_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "title" VARCHAR(300) NOT NULL DEFAULT 'Untitled',
    "content_json" JSONB NOT NULL,
    "content_text" TEXT NOT NULL DEFAULT '',
    "search_vector" tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce("title", '')), 'A') ||
        setweight(to_tsvector('english', coalesce("content_text", '')), 'B')
    ) STORED,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable: page_links
CREATE TABLE "page_links" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "source_page_id" UUID NOT NULL,
    "target_page_id" UUID NOT NULL,
    "context_snippet" VARCHAR(300),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "page_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable: tags
CREATE TABLE "tags" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable: page_tags
CREATE TABLE "page_tags" (
    "page_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "page_tags_pkey" PRIMARY KEY ("page_id","tag_id")
);

-- CreateTable: collections
CREATE TABLE "collections" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable: collection_pages
CREATE TABLE "collection_pages" (
    "collection_id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "added_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "collection_pages_pkey" PRIMARY KEY ("collection_id","page_id")
);

-- CreateTable: page_revisions
CREATE TABLE "page_revisions" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "content_json" JSONB NOT NULL,
    "reason" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "page_revisions_pkey" PRIMARY KEY ("id")
);

-- Unique & Standard Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");
CREATE UNIQUE INDEX "workspaces_owner_id_key" ON "workspaces"("owner_id");

CREATE INDEX "pages_workspace_id_deleted_at_parent_page_id_sort_order_idx"
    ON "pages"("workspace_id", "deleted_at", "parent_page_id", "sort_order");
CREATE INDEX "pages_workspace_id_updated_at_idx"
    ON "pages"("workspace_id", "updated_at" DESC);
CREATE INDEX "pages_search_vector_idx"
    ON "pages" USING GIN ("search_vector");

CREATE UNIQUE INDEX "page_links_source_page_id_target_page_id_key"
    ON "page_links"("source_page_id", "target_page_id");
CREATE INDEX "page_links_target_page_id_idx" ON "page_links"("target_page_id");
CREATE INDEX "page_links_workspace_id_source_page_id_idx" ON "page_links"("workspace_id", "source_page_id");

CREATE UNIQUE INDEX "tags_workspace_id_lower_name_key"
    ON "tags"("workspace_id", lower("name"));

CREATE UNIQUE INDEX "collections_workspace_id_lower_name_key"
    ON "collections"("workspace_id", lower("name"));

CREATE INDEX "page_revisions_page_id_created_at_idx"
    ON "page_revisions"("page_id", "created_at" DESC);

-- Foreign Keys
ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "workspaces"
    ADD CONSTRAINT "workspaces_owner_id_fkey"
    FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pages"
    ADD CONSTRAINT "pages_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pages"
    ADD CONSTRAINT "pages_parent_page_id_fkey"
    FOREIGN KEY ("parent_page_id") REFERENCES "pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "page_links"
    ADD CONSTRAINT "page_links_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "page_links"
    ADD CONSTRAINT "page_links_source_page_id_fkey"
    FOREIGN KEY ("source_page_id") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "page_links"
    ADD CONSTRAINT "page_links_target_page_id_fkey"
    FOREIGN KEY ("target_page_id") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "tags"
    ADD CONSTRAINT "tags_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "page_tags"
    ADD CONSTRAINT "page_tags_page_id_fkey"
    FOREIGN KEY ("page_id") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "page_tags"
    ADD CONSTRAINT "page_tags_tag_id_fkey"
    FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "collections"
    ADD CONSTRAINT "collections_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "collection_pages"
    ADD CONSTRAINT "collection_pages_collection_id_fkey"
    FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "collection_pages"
    ADD CONSTRAINT "collection_pages_page_id_fkey"
    FOREIGN KEY ("page_id") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "page_revisions"
    ADD CONSTRAINT "page_revisions_page_id_fkey"
    FOREIGN KEY ("page_id") REFERENCES "pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
