import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type TurnstileWidgetComponent from "./TurnstileWidget";

// Reads NEXT_PUBLIC_TURNSTILE_SITE_KEY once, at import time — must be
// stubbed and the module freshly imported inside each test, same pattern
// as AddressField's NEXT_PUBLIC_GOOGLE_PLACES_API_KEY.
let TurnstileWidget: typeof TurnstileWidgetComponent;

describe("TurnstileWidget", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    delete (window as unknown as { turnstile?: unknown }).turnstile;
    document.getElementById("turnstile-script")?.remove();
  });

  describe("when no site key is configured", () => {
    beforeEach(async () => {
      vi.resetModules();
      vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
      TurnstileWidget = (await import("./TurnstileWidget")).default;
    });

    it("renders nothing and never loads the Turnstile script", () => {
      const { container } = render(<TurnstileWidget onVerify={vi.fn()} />);

      expect(container).toBeEmptyDOMElement();
      expect(document.getElementById("turnstile-script")).toBeNull();
    });
  });

  describe("when a site key is configured", () => {
    const renderMock = vi.fn().mockReturnValue("widget-id");

    beforeEach(async () => {
      vi.resetModules();
      vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");
      renderMock.mockClear();
      (window as unknown as { turnstile: unknown }).turnstile = {
        render: renderMock,
        reset: vi.fn(),
      };
      TurnstileWidget = (await import("./TurnstileWidget")).default;
    });

    it("renders a container and calls turnstile.render with the configured site key", async () => {
      render(<TurnstileWidget onVerify={vi.fn()} />);

      await waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));
      const [, options] = renderMock.mock.calls[0];
      expect(options.sitekey).toBe("test-site-key");
    });

    it("calls onVerify with the token once the widget solves the challenge", async () => {
      const onVerify = vi.fn();
      render(<TurnstileWidget onVerify={onVerify} />);
      await waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));

      const [, options] = renderMock.mock.calls[0];
      options.callback("solved-token");

      expect(onVerify).toHaveBeenCalledWith("solved-token");
    });

    it("reports an empty token once the challenge expires", async () => {
      const onVerify = vi.fn();
      render(<TurnstileWidget onVerify={onVerify} />);
      await waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1));

      const [, options] = renderMock.mock.calls[0];
      options["expired-callback"]();

      expect(onVerify).toHaveBeenCalledWith("");
    });
  });
});
