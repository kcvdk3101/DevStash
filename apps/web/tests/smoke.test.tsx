import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "../src/app/page";
import { renderWithQueryClient } from "./test-utils";

describe("DevStash Web", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("renders sign-in screen when session restore returns 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "No session" } }), {
          status: 401,
        })
      )
    );

    renderWithQueryClient(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText("DevStash")).toBeTruthy();
      expect(screen.getByText("Sign In")).toBeTruthy();
    });
  });
});
