# Example: Form Mutation, Validation & Security Tests

Feature-agnostic full vertical slice demonstrating pure input validation, safe URL scheme checking, TanStack Query mutation with cache invalidation, double-submit prevention, accessible form UI, and targeted security tests (XSS inert rendering + rapid double-click).

> Only uses packages installed in `apps/web/package.json` (`react`, `@tanstack/react-query`, `@testing-library/react`, `vitest`). Adapt entity and path names to the actual feature spec.

## 1. Pure Validation & Safe URL Helper (`src/lib/resourceValidation.ts`)
Keep validation pure and React-free so it can be unit-tested cleanly and reused across components:

```ts
export interface ResourceFormValues {
  title: string;
  url: string;
}

export interface ResourceFormErrors {
  title?: string;
  url?: string;
}

/**
 * Allows only explicit HTTP(S) URLs or same-origin relative paths (rejecting
 * protocol-relative `//`, `javascript:`, and `data:` schemes).
 */
export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateResourceForm(values: ResourceFormValues): ResourceFormErrors {
  const errors: ResourceFormErrors = {};
  const title = values.title.trim();
  const url = values.url.trim();

  if (title.length === 0) {
    errors.title = "Title is required.";
  } else if (title.length > 120) {
    errors.title = "Title must be 120 characters or fewer.";
  }

  if (url.length > 0 && !isSafeHttpUrl(url)) {
    errors.url = "Enter a valid http://, https://, or relative / URL.";
  }

  return errors;
}
```

## 2. Mutation Hook with Cache Invalidation (`src/hooks/useCreateResource.ts`)
Assumes `createResource(payload)` exists in `src/lib/api.ts` using the shared `request<T>()` helper:

```ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createResource } from "@/lib/api";
import { resourceKeys } from "@/lib/queryKeys";

import type { Resource } from "@/lib/api";

export interface CreateResourcePayload {
  title: string;
  url?: string;
}

/**
 * Creates a new resource and invalidates cached resource lists on success.
 */
export function useCreateResource() {
  const queryClient = useQueryClient();

  return useMutation<Resource, Error, CreateResourcePayload>({
    mutationFn: (payload) => createResource(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: resourceKeys.lists() });
    },
  });
}
```

## 3. Accessible Form Component (`src/components/CreateResourceForm.tsx`)
Colocates draft input state, validates before calling the API, disables the submit button while pending (preventing double-submit), renders server errors safely as text, and resets on success:

```tsx
"use client";

import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";

import { useCreateResource } from "@/hooks/useCreateResource";
import { validateResourceForm } from "@/lib/resourceValidation";

import type { Resource } from "@/lib/api";
import type { ResourceFormErrors } from "@/lib/resourceValidation";

interface CreateResourceFormProps {
  onCreated?: (resource: Resource) => void;
}

export function CreateResourceForm({ onCreated }: CreateResourceFormProps) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ResourceFormErrors>({});

  const createMutation = useCreateResource();

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setTitle(event.target.value);
    if (fieldErrors.title) {
      setFieldErrors((prev) => ({ ...prev, title: undefined }));
    }
  };

  const handleUrlChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setUrl(event.target.value);
    if (fieldErrors.url) {
      setFieldErrors((prev) => ({ ...prev, url: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (createMutation.isPending) return;

    const errors = validateResourceForm({ title, url });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const trimmedUrl = url.trim();
    createMutation.mutate(
      {
        title: title.trim(),
        url: trimmedUrl.length > 0 ? trimmedUrl : undefined,
      },
      {
        onSuccess: (created) => {
          setTitle("");
          setUrl("");
          setFieldErrors({});
          onCreated?.(created);
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor="resource-title">Title</label>
        <input
          id="resource-title"
          name="title"
          type="text"
          value={title}
          onChange={handleTitleChange}
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? "resource-title-error" : undefined}
        />
        {fieldErrors.title ? (
          <p id="resource-title-error" role="alert">
            {fieldErrors.title}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="resource-url">URL (optional)</label>
        <input
          id="resource-url"
          name="url"
          type="url"
          value={url}
          onChange={handleUrlChange}
          aria-invalid={Boolean(fieldErrors.url)}
          aria-describedby={fieldErrors.url ? "resource-url-error" : undefined}
        />
        {fieldErrors.url ? (
          <p id="resource-url-error" role="alert">
            {fieldErrors.url}
          </p>
        ) : null}
      </div>

      {createMutation.isError ? (
        <p role="alert">
          {createMutation.error.message || "Failed to save resource. Please try again."}
        </p>
      ) : null}

      <button type="submit" disabled={createMutation.isPending}>
        {createMutation.isPending ? "Saving..." : "Create resource"}
      </button>
    </form>
  );
}
```

## 4. Form & Security Test Suite (`tests/create-resource-form.test.tsx`)
Covers client validation (including unsafe URL scheme blocking), happy path payload + reset, server error retention, double-submit prevention, and XSS inert rendering:

```tsx
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CreateResourceForm } from "@/components/CreateResourceForm";
import { ResourceList } from "@/components/ResourceList";

import { renderWithQueryClient } from "./test-utils";

describe("CreateResourceForm", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("blocks empty titles and unsafe javascript: URLs without sending a request", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderWithQueryClient(<CreateResourceForm />);

    fireEvent.change(screen.getByLabelText(/url/i), {
      target: { value: "javascript:alert(1)" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create resource/i }));

    const alerts = screen.getAllByRole("alert");
    expect(alerts[0]).toHaveTextContent(/title is required/i);
    expect(alerts[1]).toHaveTextContent(/valid http/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("submits payload, disables button while pending, prevents double-submit, and resets", async () => {
    let resolveResponse!: (response: Response) => void;
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    const fetchMock = vi.fn().mockReturnValueOnce(pendingResponse);
    vi.stubGlobal("fetch", fetchMock);

    const onCreated = vi.fn();
    renderWithQueryClient(<CreateResourceForm onCreated={onCreated} />);

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: "  Security Guide  " },
    });
    fireEvent.change(screen.getByLabelText(/url/i), {
      target: { value: "https://example.com/security" },
    });

    const submitButton = screen.getByRole("button", { name: /create resource/i });
    fireEvent.click(submitButton);
    fireEvent.click(submitButton); // rapid second click must not fire a second request

    expect(await screen.findByRole("button", { name: /saving/i })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/resources");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      title: "Security Guide",
      url: "https://example.com/security",
    });

    resolveResponse(
      new Response(
        JSON.stringify({
          id: "res-2",
          title: "Security Guide",
          url: "https://example.com/security",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText(/title/i)).toHaveValue("");
    expect(screen.getByRole("button", { name: /create resource/i })).toBeEnabled();
  });

  it("retains user input when the server returns an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Title already exists" } }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    renderWithQueryClient(<CreateResourceForm />);

    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: "Duplicate Title" },
    });
    fireEvent.click(screen.getByRole("button", { name: /create resource/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Title already exists");
    expect(screen.getByLabelText(/title/i)).toHaveValue("Duplicate Title");
  });
});

describe("ResourceList XSS protection", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders untrusted HTML payloads as inert literal text", () => {
    const payload = '<script>alert(1)</script><img src="x" onerror="alert(1)" />';

    const { container } = renderWithQueryClient(
      <ResourceList
        state={{
          status: "ready",
          items: [{ id: "res-xss", title: payload }],
          retry: vi.fn(),
        }}
      />,
    );

    expect(screen.getByText(payload)).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });
});
```
