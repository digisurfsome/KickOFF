// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

export default defineSchema({
  // Convex Auth system tables (users, authAccounts, authSessions,
  // authVerificationCodes, authVerifiers, authRateLimits, authRefreshTokens).
  // Spread FIRST, then re-declare `users` to add app fields.
  ...authTables,

  users: defineTable({
    // —— fields Convex Auth reads/writes (keep, all optional) ——
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    image: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    // —— app fields (ALL optional — auth inserts bare {email} first) ——
    role: v.optional(
      v.union(v.literal("operator"), v.literal("creator"), v.literal("member")),
    ),
    creatorId: v.optional(v.id("users")),
    status: v.optional(v.union(v.literal("active"), v.literal("revoked"))),
    createdVia: v.optional(
      v.union(v.literal("seed"), v.literal("token"), v.literal("webhook")),
    ),
    createdAt: v.optional(v.number()),
  })
    .index("by_email", ["email"])
    .index("by_role", ["role"])
    .index("by_creator", ["creatorId"]),

  provisioningTokens: defineTable({
    token: v.string(),
    issuerId: v.id("users"),
    targetRole: v.union(
      v.literal("operator"),
      v.literal("creator"),
      v.literal("member"),
    ),
    creatorScopeId: v.optional(v.id("users")),
    email: v.optional(v.string()),
    maxUses: v.optional(v.number()), // absent = unlimited uses (standing link)
    usedCount: v.number(),
    expiresAt: v.optional(v.number()), // absent = never expires; rotate manually

    revoked: v.boolean(),
    purpose: v.union(v.literal("signup"), v.literal("activation")),
    createdAt: v.number(),
  }).index("by_token", ["token"]),

  // BYOK AI provider keys. Write-only from the client: the raw `key` is never
  // returned by any public query — clients only ever see `last4` (getAiStatus).
  userApiKeys: defineTable({
    userId: v.id("users"),
    provider: v.literal("openrouter"),
    key: v.string(),
    last4: v.string(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  webhooks: defineTable({
    scope: v.string(),
    signingSecretRef: v.string(), // env-var NAME, never the secret value
    active: v.boolean(),
    rotatedAt: v.optional(v.number()),
  }).index("by_scope", ["scope"]),

  // ── Kickoff app tables (additive; owner-keyed tables are cascaded in
  // convex/operator.ts → deleteUserAccount) ──────────────────────────────────

  operatorSettings: defineTable({
    userId: v.id("users"),
    defaultEmail: v.optional(v.string()),
    defaultBuildModel: v.optional(v.string()),
    defaultTemplate: v.optional(
      v.union(v.literal("hub-internal"), v.literal("public")),
    ),
  }).index("by_user", ["userId"]),

  projects: defineTable({
    userId: v.id("users"),
    name: v.string(),
    slug: v.string(),
    template: v.union(v.literal("hub-internal"), v.literal("public")),
    aiProvider: v.string(),
    status: v.union(
      v.literal("active"),
      v.literal("shipped"),
      v.literal("archived"),
    ),
    currentStep: v.number(), // 0-7
    repoUrl: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_status", ["userId", "status"])
    .index("by_slug", ["slug"]),

  intake: defineTable({
    projectId: v.id("projects"),
    appName: v.string(),
    slug: v.string(),
    repoUrl: v.optional(v.string()),
    template: v.union(v.literal("hub-internal"), v.literal("public")),
    aiProvider: v.string(),
    description: v.string(),
    problemAndGoal: v.string(),
    targetUser: v.string(),
    operatorEmail: v.string(),
    repoName: v.string(),
    buildModel: v.string(),
    userFlowNarrative: v.string(),
    coreFeatures: v.array(v.object({ title: v.string(), detail: v.string() })),
    supportingFeatures: v.array(
      v.object({ title: v.string(), detail: v.string() }),
    ),
    dataTables: v.array(
      v.object({
        tableName: v.string(),
        fields: v.string(),
        indexes: v.string(),
      }),
    ),
    outOfScopeItems: v.array(v.object({ text: v.string() })),
    acceptanceCriteria: v.array(v.object({ text: v.string() })),
    laterVersions: v.array(
      v.object({
        title: v.string(),
        detail: v.string(),
        versionTag: v.union(v.literal("v2"), v.literal("v3"), v.literal("later")),
      }),
    ),
    isDraft: v.boolean(),
    updatedAt: v.number(),
  }).index("by_project", ["projectId"]),

  documents: defineTable({
    projectId: v.id("projects"),
    kind: v.union(
      v.literal("description"),
      v.literal("featureList"),
      v.literal("prdAddendum"),
      v.literal("dispatch"),
      v.literal("prdChecklist"),
      v.literal("prd"),
    ),
    version: v.number(),
    content: v.string(),
    // Block key → block version at generation time.
    standardTextVersions: v.record(v.string(), v.number()),
    generatedAt: v.number(),
  })
    .index("by_project", ["projectId"])
    .index("by_project_kind", ["projectId", "kind"]),

  standardText: defineTable({
    key: v.string(),
    content: v.string(),
    version: v.number(),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  stepProgress: defineTable({
    projectId: v.id("projects"),
    stepIndex: v.number(), // 0-7
    completed: v.boolean(),
    completedAt: v.optional(v.number()),
    note: v.optional(v.string()),
    subChecks: v.array(
      v.object({
        label: v.string(),
        checked: v.boolean(),
        checkedAt: v.optional(v.number()),
      }),
    ),
    vetEnabled: v.optional(v.boolean()), // step 1 only
  })
    .index("by_project", ["projectId"])
    .index("by_project_step", ["projectId", "stepIndex"]),

  // GitHub PAT, write-only from the client (same pattern as userApiKeys):
  // the raw token is only readable via an internal query called from actions.
  githubTokens: defineTable({
    userId: v.id("users"),
    tokenEncrypted: v.string(),
    login: v.string(),
    last4: v.string(),
    verifiedAt: v.number(),
  }).index("by_user", ["userId"]),

  projectNotes: defineTable({
    projectId: v.id("projects"),
    userId: v.id("users"),
    body: v.string(),
    createdAt: v.number(),
  }).index("by_project", ["projectId"]),

  projectLinks: defineTable({
    projectId: v.id("projects"),
    repoUrl: v.optional(v.string()),
    vercelUrl: v.optional(v.string()),
    convexDashboardUrl: v.optional(v.string()),
    liveUrl: v.optional(v.string()),
    hubCardUrl: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_project", ["projectId"]),

  provisioningEvents: defineTable({
    externalId: v.string(),
    source: v.string(),
    type: v.string(),
    targetEmail: v.string(),
    role: v.union(
      v.literal("operator"),
      v.literal("creator"),
      v.literal("member"),
    ),
    status: v.union(
      v.literal("received"),
      v.literal("processed"),
      v.literal("failed"),
    ),
    userId: v.optional(v.id("users")),
    receivedAt: v.number(),
  }).index("by_externalId", ["externalId"]), // idempotency key
});
