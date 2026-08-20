// components/kickoff/settings/StandardTextSection.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

type Block = {
  _id: string;
  key: string;
  content: string;
  version: number;
  updatedAt: number;
};

let blocks: Block[] | undefined;
const update = vi.fn(() => Promise.resolve({ version: 2 }));
vi.mock("convex/react", async (orig) => ({
  ...(await orig<typeof import("convex/react")>()),
  useQuery: vi.fn(() => blocks),
  useMutation: vi.fn(() => update),
}));

import { StandardTextSection } from "./StandardTextSection";

beforeEach(() => {
  update.mockClear();
});

describe("StandardTextSection", () => {
  test("shows a skeleton while loading", () => {
    blocks = undefined;
    render(<StandardTextSection />);
    expect(screen.getByTestId("standard-text-loading")).toBeInTheDocument();
  });

  test("lists every block with its version badge", () => {
    blocks = [
      { _id: "1", key: "buildContext", content: "a", version: 3, updatedAt: 0 },
      { _id: "2", key: "templateRepo", content: "b", version: 1, updatedAt: 0 },
    ];
    render(<StandardTextSection />);
    expect(screen.getByText("buildContext")).toBeInTheDocument();
    expect(screen.getByText("templateRepo")).toBeInTheDocument();
    expect(screen.getByText("v3")).toBeInTheDocument();
  });

  test("selecting a block opens its content and saving calls update", async () => {
    blocks = [
      { _id: "1", key: "conventions", content: "Old text", version: 1, updatedAt: 0 },
    ];
    render(<StandardTextSection />);
    await userEvent.click(screen.getByRole("button", { name: /conventions/i }));
    const editor = screen.getByLabelText("conventions");
    expect(editor).toHaveValue("Old text");
    await userEvent.clear(editor);
    await userEvent.type(editor, "New text");
    await userEvent.click(screen.getByRole("button", { name: /^save$/i }));
    expect(update).toHaveBeenCalledWith({ key: "conventions", content: "New text" });
  });

  test("prompts to run the seed when the store is empty", () => {
    blocks = [];
    render(<StandardTextSection />);
    expect(screen.getByText(/npx convex run standardText:seed/i)).toBeInTheDocument();
  });
});
