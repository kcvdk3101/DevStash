import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "../src/app/page";

describe("DevStash Web", () => {
  it("renders sign-in screen when session restore returns 401", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "No session" } }), {
          status: 401,
        })
      )
    );

    render(<HomePage />);

    await waitFor(() => {
      expect(screen.getByText("DevStash")).toBeTruthy();
      expect(screen.getByText("Sign In")).toBeTruthy();
    });

    vi.unstubAllGlobals();
  });
});
