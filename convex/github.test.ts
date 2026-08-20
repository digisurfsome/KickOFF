// convex/github.test.ts — GitHub token + repo creation, fetch stubbed.
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";

const modules = import.meta.glob("./**/*.ts");

async function setup() {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", { email: "op@x.com", role: "operator", status: "active" }),
  );
  const asOp = t.withIdentity({ subject: userId });
  await t.mutation(internal.standardText.seed, {});
  const { projectId } = await asOp.mutation(api.projects.create, {
    name: "App",
    slug: "app",
    template: "hub-internal",
  });
  return { t, asOp, projectId, userId };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn(handler));
}

describe("githubTokens.verifyAndSave", () => {
  test("verifies against GET /user and stores login + last4", async () => {
    const { asOp } = await setup();
    stubFetch((url) => {
      expect(url).toBe("https://api.github.com/user");
      return new Response(JSON.stringify({ login: "digisurfsome" }), { status: 200 });
    });
    const result = await asOp.action(api.githubTokens.verifyAndSave, {
      token: "ghp_secret_token_abcd",
    });
    expect(result).toEqual({
      configured: true,
      login: "digisurfsome",
      last4: "abcd",
      error: null,
    });
    const status = await asOp.query(api.githubTokens.getStatus, {});
    expect(status).toEqual({ configured: true, login: "digisurfsome", last4: "abcd" });
  });

  test("a 401 returns an error and stores nothing", async () => {
    const { asOp } = await setup();
    stubFetch(() => new Response("{}", { status: 401 }));
    const result = await asOp.action(api.githubTokens.verifyAndSave, {
      token: "ghp_bad",
    });
    expect(result.configured).toBe(false);
    expect(result.error).toMatch(/401/);
    const status = await asOp.query(api.githubTokens.getStatus, {});
    expect(status.configured).toBe(false);
  });

  test("getStatus never returns a token field", async () => {
    const { asOp } = await setup();
    stubFetch(() => new Response(JSON.stringify({ login: "x" }), { status: 200 }));
    await asOp.action(api.githubTokens.verifyAndSave, { token: "ghp_secret_token_abcd" });
    const status = await asOp.query(api.githubTokens.getStatus, {});
    expect(Object.keys(status).sort()).toEqual(["configured", "last4", "login"]);
    expect(JSON.stringify(status)).not.toContain("ghp_secret_token");
  });

  test("remove deletes the token", async () => {
    const { asOp } = await setup();
    stubFetch(() => new Response(JSON.stringify({ login: "x" }), { status: 200 }));
    await asOp.action(api.githubTokens.verifyAndSave, { token: "ghp_secret_token_abcd" });
    await asOp.mutation(api.githubTokens.remove, {});
    const status = await asOp.query(api.githubTokens.getStatus, {});
    expect(status.configured).toBe(false);
  });
});

describe("github.createRepoFromTemplate", () => {
  async function setupWithToken() {
    const ctx = await setup();
    stubFetch(() => new Response(JSON.stringify({ login: "digisurfsome" }), { status: 200 }));
    await ctx.asOp.action(api.githubTokens.verifyAndSave, { token: "ghp_tok_1234" });
    vi.unstubAllGlobals();
    return ctx;
  }

  test("creates a private repo from the templateRepo block and ticks step 0", async () => {
    const { asOp, projectId } = await setupWithToken();
    stubFetch((url, init) => {
      expect(url).toBe("https://api.github.com/repos/martincrumlish/aic26codebase/generate");
      const body = JSON.parse((init?.body as string) ?? "{}");
      expect(body).toEqual({ name: "app", private: true });
      expect((init?.headers as Record<string, string>).Authorization).toBe(
        "Bearer ghp_tok_1234",
      );
      return new Response(
        JSON.stringify({ html_url: "https://github.com/digisurfsome/app" }),
        { status: 201 },
      );
    });
    const result = await asOp.action(api.github.createRepoFromTemplate, { projectId });
    expect(result).toEqual({
      status: "created",
      repoUrl: "https://github.com/digisurfsome/app",
    });
    const project = await asOp.query(api.projects.get, { projectId });
    expect(project?.repoUrl).toBe("https://github.com/digisurfsome/app");
    const steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[0].completed).toBe(true);
  });

  test("422 maps to name-exists without touching the project", async () => {
    const { asOp, projectId } = await setupWithToken();
    stubFetch(() => new Response(JSON.stringify({ message: "name exists" }), { status: 422 }));
    const result = await asOp.action(api.github.createRepoFromTemplate, { projectId });
    expect(result.status).toBe("name-exists");
    const project = await asOp.query(api.projects.get, { projectId });
    expect(project?.repoUrl).toBeUndefined();
  });

  test("other GitHub errors return the message without throwing", async () => {
    const { asOp, projectId } = await setupWithToken();
    stubFetch(
      () => new Response(JSON.stringify({ message: "Resource not accessible" }), { status: 403 }),
    );
    const result = await asOp.action(api.github.createRepoFromTemplate, { projectId });
    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.message).toMatch(/Resource not accessible/);
    }
  });

  test("without a saved token returns a helpful error", async () => {
    const { asOp, projectId } = await setup();
    stubFetch(() => {
      throw new Error("fetch should not be called");
    });
    const result = await asOp.action(api.github.createRepoFromTemplate, { projectId });
    expect(result.status).toBe("error");
    if (result.status === "error") {
      expect(result.message).toMatch(/No GitHub token/);
    }
  });
});
