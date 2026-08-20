// components/kickoff/documents/DocumentsTab.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

type DocRow = {
  _id: string;
  kind: string;
  version: number;
  content: string;
  generatedAt: number;
};

let documents: DocRow[] | undefined;
let project: { _id: string; repoUrl?: string } | undefined | null;
const generateAll = vi.fn(() => Promise.resolve(null));
const regenerate = vi.fn(() => Promise.resolve(null));
const savePrd = vi.fn(() => Promise.resolve({ version: 1 }));

vi.mock("convex/react", async (orig) => {
  const { getFunctionName } = await import("convex/server");
  return {
    ...(await orig<typeof import("convex/react")>()),
    useQuery: vi.fn((ref: unknown) => {
      const name = getFunctionName(ref as Parameters<typeof getFunctionName>[0]);
      if (name.includes("documents")) return documents;
      return project;
    }),
    useMutation: vi.fn((ref: unknown) => {
      const name = getFunctionName(ref as Parameters<typeof getFunctionName>[0]);
      if (name.includes("generateAll")) return generateAll;
      if (name.includes("regenerate")) return regenerate;
      return savePrd;
    }),
  };
});

import { DocumentsTab } from "./DocumentsTab";
import type { Id } from "@/convex/_generated/dataModel";

const projectId = "p1" as Id<"projects">;

beforeEach(() => {
  generateAll.mockClear();
  regenerate.mockClear();
  savePrd.mockClear();
  project = { _id: "p1" };
});

describe("DocumentsTab", () => {
  test("shows skeletons while loading", () => {
    documents = undefined;
    render(<DocumentsTab projectId={projectId} />);
    expect(screen.getByTestId("documents-loading")).toBeInTheDocument();
  });

  test("empty state offers Generate all documents", async () => {
    documents = [];
    render(<DocumentsTab projectId={projectId} />);
    expect(screen.getByText("No documents yet")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /generate all documents/i }),
    );
    expect(generateAll).toHaveBeenCalledWith({ projectId });
  });

  test("renders document cards with version badges", () => {
    documents = [
      { _id: "d1", kind: "featureList", version: 2, content: "# FL", generatedAt: Date.now() },
    ];
    render(<DocumentsTab projectId={projectId} />);
    expect(screen.getByText("Feature List (doc-05)")).toBeInTheDocument();
    expect(screen.getByText("v2")).toBeInTheDocument();
  });

  test("dispatch card is locked (Copy disabled) without a repo URL", () => {
    project = { _id: "p1" };
    documents = [
      { _id: "d1", kind: "dispatch", version: 1, content: "placeholder", generatedAt: Date.now() },
    ];
    render(<DocumentsTab projectId={projectId} />);
    const copyButton = screen.getByRole("button", { name: /copy/i });
    expect(copyButton).toBeDisabled();
  });

  test("dispatch card Copy is enabled once a repo URL exists", () => {
    project = { _id: "p1", repoUrl: "https://github.com/o/r" };
    documents = [
      { _id: "d1", kind: "dispatch", version: 1, content: "# Dispatch", generatedAt: Date.now() },
    ];
    render(<DocumentsTab projectId={projectId} />);
    expect(screen.getByRole("button", { name: /copy/i })).toBeEnabled();
  });

  test("saving a pasted PRD calls savePrd", async () => {
    documents = [];
    render(<DocumentsTab projectId={projectId} />);
    await userEvent.type(screen.getByLabelText(/paste prd/i), "# My PRD");
    await userEvent.click(screen.getByRole("button", { name: /save prd/i }));
    expect(savePrd).toHaveBeenCalledWith({ projectId, content: "# My PRD" });
  });
});
