-- Phase 2: Collections, JSONB DataRecords (+ GIN index), CustomEndpoints, ApiTokens, ApiRequestLogs

CREATE TABLE "collections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "fields" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "collections_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "collections_user_id_name_key" ON "collections"("user_id", "name");
CREATE INDEX "collections_user_id_idx" ON "collections"("user_id");

CREATE TABLE "data_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "collection_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "data_records_collection_id_fkey"
        FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "data_records_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "data_records_user_id_idx" ON "data_records"("user_id");
CREATE INDEX "data_records_collection_id_idx" ON "data_records"("collection_id");
CREATE INDEX "data_records_user_id_collection_id_idx" ON "data_records"("user_id", "collection_id");
CREATE INDEX "data_records_data_idx" ON "data_records" USING GIN ("data");

CREATE TABLE "custom_endpoints" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "collection_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'GET',
    "selected_fields" JSONB NOT NULL,
    "allowed_filters" JSONB NOT NULL,
    "sort" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_endpoints_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "custom_endpoints_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "custom_endpoints_collection_id_fkey"
        FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "custom_endpoints_user_id_slug_key" ON "custom_endpoints"("user_id", "slug");
CREATE INDEX "custom_endpoints_user_id_idx" ON "custom_endpoints"("user_id");
CREATE INDEX "custom_endpoints_collection_id_idx" ON "custom_endpoints"("collection_id");
CREATE INDEX "custom_endpoints_slug_idx" ON "custom_endpoints"("slug");

CREATE TABLE "api_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "endpoint_id" UUID NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Default Token',
    "token_hash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "last_used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "api_tokens_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "api_tokens_endpoint_id_fkey"
        FOREIGN KEY ("endpoint_id") REFERENCES "custom_endpoints"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "api_tokens_token_hash_key" ON "api_tokens"("token_hash");
CREATE INDEX "api_tokens_user_id_idx" ON "api_tokens"("user_id");
CREATE INDEX "api_tokens_endpoint_id_idx" ON "api_tokens"("endpoint_id");
CREATE INDEX "api_tokens_token_hash_idx" ON "api_tokens"("token_hash");

CREATE TABLE "api_request_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "endpoint_id" UUID NOT NULL,
    "token_id" UUID,
    "status" INTEGER NOT NULL,
    "latency_ms" INTEGER NOT NULL,
    "error_code" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_request_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "api_request_logs_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "api_request_logs_endpoint_id_fkey"
        FOREIGN KEY ("endpoint_id") REFERENCES "custom_endpoints"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "api_request_logs_token_id_fkey"
        FOREIGN KEY ("token_id") REFERENCES "api_tokens"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "api_request_logs_user_id_created_at_idx" ON "api_request_logs"("user_id", "created_at");
CREATE INDEX "api_request_logs_endpoint_id_created_at_idx" ON "api_request_logs"("endpoint_id", "created_at");
CREATE INDEX "api_request_logs_token_id_idx" ON "api_request_logs"("token_id");

-- Defense-in-depth Row Level Security across all exposed public tables
ALTER TABLE "collections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "data_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "custom_endpoints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_request_logs" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "collections_owner_select" ON "collections"
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = "user_id");
CREATE POLICY "collections_owner_insert" ON "collections"
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "collections_owner_update" ON "collections"
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = "user_id") WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "collections_owner_delete" ON "collections"
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = "user_id");

CREATE POLICY "data_records_owner_select" ON "data_records"
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = "user_id");
CREATE POLICY "data_records_owner_insert" ON "data_records"
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "data_records_owner_update" ON "data_records"
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = "user_id") WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "data_records_owner_delete" ON "data_records"
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = "user_id");

CREATE POLICY "custom_endpoints_owner_select" ON "custom_endpoints"
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = "user_id");
CREATE POLICY "custom_endpoints_owner_insert" ON "custom_endpoints"
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "custom_endpoints_owner_update" ON "custom_endpoints"
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = "user_id") WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "custom_endpoints_owner_delete" ON "custom_endpoints"
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = "user_id");

CREATE POLICY "api_tokens_owner_select" ON "api_tokens"
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = "user_id");
CREATE POLICY "api_tokens_owner_insert" ON "api_tokens"
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "api_tokens_owner_update" ON "api_tokens"
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = "user_id") WITH CHECK ((SELECT auth.uid()) = "user_id");
CREATE POLICY "api_tokens_owner_delete" ON "api_tokens"
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = "user_id");

CREATE POLICY "api_request_logs_owner_select" ON "api_request_logs"
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = "user_id");
