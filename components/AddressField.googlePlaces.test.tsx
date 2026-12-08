import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import type AddressFieldComponent from "./AddressField";
import type { preloadGooglePlacesLibrary as PreloadFn } from "./AddressField";

// The module reads NEXT_PUBLIC_GOOGLE_PLACES_API_KEY once, at import time —
// it must be stubbed and the module freshly imported inside each test
// (after vi.resetModules()), not imported once at the top of this file.
let AddressField: typeof AddressFieldComponent;
let preloadGooglePlacesLibrary: typeof PreloadFn;

interface FakePlace {
  formattedAddress?: string;
  fetchFields: ReturnType<typeof vi.fn>;
}

interface FakePlacePrediction {
  placeId: string;
  text: { toString(): string };
  toPlace(): FakePlace;
}

function makeSuggestion(placeId: string, label: string, formattedAddress: string) {
  const place: FakePlace = {
    formattedAddress: undefined,
    fetchFields: vi.fn().mockImplementation(async () => {
      place.formattedAddress = formattedAddress;
    }),
  };
  const placePrediction: FakePlacePrediction = {
    placeId,
    text: { toString: () => label },
    toPlace: () => place,
  };
  return { placePrediction };
}

// AddressField only receives a `value`/`onChange` pair, like any other
// controlled input — this wrapper is what lets typed keystrokes actually
// accumulate in these tests, the same way SurveyForm's own state does.
function ControlledAddressField(props: { invalid?: boolean }) {
  const [value, setValue] = useState("");
  return <AddressField value={value} onChange={setValue} {...props} />;
}

describe("AddressField with Google Places configured", () => {
  let fetchAutocompleteSuggestionsMock: ReturnType<typeof vi.fn>;
  let sessionTokenInstances: object[];

  class FakeAutocompleteSessionToken {
    constructor() {
      sessionTokenInstances.push(this);
    }
  }

  beforeEach(async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_PLACES_API_KEY", "test-key");
    sessionTokenInstances = [];
    fetchAutocompleteSuggestionsMock = vi.fn().mockResolvedValue({ suggestions: [] });

    (window as unknown as { google: unknown }).google = {
      maps: {
        importLibrary: vi.fn().mockResolvedValue({
          AutocompleteSuggestion: {
            fetchAutocompleteSuggestions: fetchAutocompleteSuggestionsMock,
          },
          AutocompleteSessionToken: FakeAutocompleteSessionToken,
        }),
      },
    };

    const mod = await import("./AddressField");
    AddressField = mod.default;
    preloadGooglePlacesLibrary = mod.preloadGooglePlacesLibrary;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    delete (window as unknown as { google?: unknown }).google;
  });

  it("preloads the places library ahead of the field mounting, so it's warm by the time the user reaches it", () => {
    preloadGooglePlacesLibrary();

    expect(window.google!.maps.importLibrary).toHaveBeenCalledWith("places");
  });

  it("renders a plain text input, not a third-party custom element", () => {
    render(<ControlledAddressField />);

    expect(screen.getByPlaceholderText(/street address/i).tagName).toBe("INPUT");
  });

  it("fetches suggestions for what the user typed, with a session token for billing", async () => {
    const user = userEvent.setup();
    render(<ControlledAddressField />);

    await user.type(screen.getByPlaceholderText(/street address/i), "123 Main");

    await waitFor(() => {
      expect(fetchAutocompleteSuggestionsMock).toHaveBeenCalledWith({
        input: "123 Main",
        includedRegionCodes: ["us"],
        sessionToken: sessionTokenInstances[0],
      });
    });
  });

  it("does not fetch suggestions while the input is empty", async () => {
    render(<ControlledAddressField />);

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(fetchAutocompleteSuggestionsMock).not.toHaveBeenCalled();
  });

  it("shows the fetched suggestions in a list below the input", async () => {
    fetchAutocompleteSuggestionsMock.mockResolvedValue({
      suggestions: [makeSuggestion("place-1", "123 Main St, Springfield, IL", "123 Main St, Springfield, IL 62704")],
    });
    const user = userEvent.setup();
    render(<ControlledAddressField />);

    await user.type(screen.getByPlaceholderText(/street address/i), "123 Main");

    expect(await screen.findByText("123 Main St, Springfield, IL")).toBeInTheDocument();
  });

  it("selecting a suggestion fetches its formatted address and reports it, then closes the list", async () => {
    fetchAutocompleteSuggestionsMock.mockResolvedValue({
      suggestions: [makeSuggestion("place-1", "123 Main St, Springfield, IL", "123 Main St, Springfield, IL 62704")],
    });
    const user = userEvent.setup();
    render(<ControlledAddressField />);

    await user.type(screen.getByPlaceholderText(/street address/i), "123 Main");
    const option = await screen.findByText("123 Main St, Springfield, IL");
    await user.click(option);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/street address/i)).toHaveValue(
        "123 Main St, Springfield, IL 62704"
      );
    });
    expect(screen.queryByText("123 Main St, Springfield, IL")).not.toBeInTheDocument();
  });

  it("does not reopen the suggestions list after selecting one, even once the debounce for the now-filled-in value would fire", async () => {
    fetchAutocompleteSuggestionsMock.mockResolvedValue({
      suggestions: [makeSuggestion("place-1", "123 Main St, Springfield, IL", "123 Main St, Springfield, IL 62704")],
    });
    const user = userEvent.setup();
    render(<ControlledAddressField />);

    await user.type(screen.getByPlaceholderText(/street address/i), "123 Main");
    const option = await screen.findByText("123 Main St, Springfield, IL");
    await user.click(option);

    await waitFor(() =>
      expect(screen.getByPlaceholderText(/street address/i)).toHaveValue(
        "123 Main St, Springfield, IL 62704"
      )
    );
    expect(fetchAutocompleteSuggestionsMock).toHaveBeenCalledTimes(1);

    await new Promise((resolve) => setTimeout(resolve, 350));

    expect(fetchAutocompleteSuggestionsMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("generates a fresh session token for the next session after a selection, instead of reusing the spent one", async () => {
    fetchAutocompleteSuggestionsMock.mockResolvedValue({
      suggestions: [makeSuggestion("place-1", "123 Main St, Springfield, IL", "123 Main St, Springfield, IL 62704")],
    });
    const user = userEvent.setup();
    render(<ControlledAddressField />);
    const input = screen.getByPlaceholderText(/street address/i);

    await user.type(input, "123 Main");
    const option = await screen.findByText("123 Main St, Springfield, IL");
    await user.click(option);
    await waitFor(() => expect(input).toHaveValue("123 Main St, Springfield, IL 62704"));

    await user.clear(input);
    await user.type(input, "456 Oak");

    await waitFor(() => {
      expect(sessionTokenInstances).toHaveLength(2);
      expect(fetchAutocompleteSuggestionsMock).toHaveBeenLastCalledWith({
        input: "456 Oak",
        includedRegionCodes: ["us"],
        sessionToken: sessionTokenInstances[1],
      });
    });
  });

  it("does not crash and shows no suggestions if the fetch fails", async () => {
    fetchAutocompleteSuggestionsMock.mockRejectedValue(new Error("network error"));
    const user = userEvent.setup();
    render(<ControlledAddressField />);

    await user.type(screen.getByPlaceholderText(/street address/i), "123 Main");

    await waitFor(() => expect(fetchAutocompleteSuggestionsMock).toHaveBeenCalled());
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("closes the suggestions list when clicking outside the field", async () => {
    fetchAutocompleteSuggestionsMock.mockResolvedValue({
      suggestions: [makeSuggestion("place-1", "123 Main St, Springfield, IL", "123 Main St, Springfield, IL 62704")],
    });
    const user = userEvent.setup();
    render(
      <div>
        <ControlledAddressField />
        <button type="button">elsewhere</button>
      </div>
    );

    await user.type(screen.getByPlaceholderText(/street address/i), "123 Main");
    await screen.findByText("123 Main St, Springfield, IL");

    await user.click(screen.getByText("elsewhere"));

    expect(screen.queryByText("123 Main St, Springfield, IL")).not.toBeInTheDocument();
  });

  it("ignores a stale response from an earlier keystroke that resolves after a later one", async () => {
    let resolveFirst: (v: unknown) => void = () => {};
    fetchAutocompleteSuggestionsMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockResolvedValueOnce({
        suggestions: [makeSuggestion("place-2", "456 Oak Ave, Metropolis", "456 Oak Ave, Metropolis 60001")],
      });
    const user = userEvent.setup();
    render(<ControlledAddressField />);
    const input = screen.getByPlaceholderText(/street address/i);

    await user.type(input, "1");
    await waitFor(() => expect(fetchAutocompleteSuggestionsMock).toHaveBeenCalledTimes(1));
    await user.type(input, "2");
    await waitFor(() => expect(fetchAutocompleteSuggestionsMock).toHaveBeenCalledTimes(2));

    await screen.findByText("456 Oak Ave, Metropolis");

    resolveFirst({
      suggestions: [makeSuggestion("place-1", "123 Main St, Springfield, IL", "123 Main St, Springfield, IL 62704")],
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByText("123 Main St, Springfield, IL")).not.toBeInTheDocument();
    expect(screen.getByText("456 Oak Ave, Metropolis")).toBeInTheDocument();
  });
});
