// convex/lib/validation.ts — shared pure validators (also unit-tested and
// reused client-side for inline validation).

export const SLUG_RE = /^[a-z0-9-]+$/;
export const REPO_URL_RE = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

export function isValidRepoUrl(url: string): boolean {
  return REPO_URL_RE.test(url);
}

/** Derive a slug from an app name: lowercase, spaces/underscores → dashes,
 * strip everything else, collapse dashes. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
