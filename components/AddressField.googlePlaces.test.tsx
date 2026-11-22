import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

interface FakeElement extends HTMLDivElement {
  options?: unknown;
  noInputIcon?: boolean;
  value?: string;
}

describe("AddressField with Google Places configured", () => {
  let instances: FakeElement[];
  let importLibraryMock: ReturnType<typeof vi.fn>;
  let placeAutocompleteElementCtor: (options: unknown) => FakeElement;

  beforeEach(() => {
    vi.resetModules();
    instances = [];
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_PLACES_API_KEY", "test-key");

    placeAutocompleteElementCtor = function (options: unknown) {
      const el = document.createElement("div") as FakeElement;
      el.options = options;
      instances.push(el);
      return el;
    };

    importLibraryMock = vi.fn().mockImplementation(() =>
      Promise.resolve({
        PlaceAutocompleteElement:
          placeAutocompleteElementCtor as unknown as typeof google.maps.places.PlaceAutocompleteElement,
      })
    );

    (window as unknown as { google: unknown }).google = {
      maps: { importLibrary: importLibraryMock },
    };
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    delete (window as unknown as { google?: unknown }).google;
  });

  it("loads the places library and renders a PlaceAutocompleteElement without its default icon", async () => {
    const { default: AddressField } = await import("./AddressField");
    render(<AddressField value="" onChange={() => {}} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    expect(importLibraryMock).toHaveBeenCalledWith("places");
    expect(instances[0].options).toEqual({ includedRegionCodes: ["us"] });
    expect(instances[0].noInputIcon).toBe(true);
  });

  it("seeds the widget with an already-saved address (e.g. after navigating back)", async () => {
    const { default: AddressField } = await import("./AddressField");
    render(<AddressField value="123 Main St, Springfield, IL" onChange={() => {}} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    expect(instances[0].value).toBe("123 Main St, Springfield, IL");
  });

  it("sets the element's id when an id prop is provided", async () => {
    const { default: AddressField } = await import("./AddressField");
    render(<AddressField id="address" value="" onChange={() => {}} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    expect(instances[0].id).toBe("address");
  });

  it("calls onChange with the selected place's formatted address", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    const event = new Event("gmp-select") as Event & { placePrediction: unknown };
    event.placePrediction = {
      toPlace: () => ({
        fetchFields: vi.fn().mockResolvedValue(undefined),
        formattedAddress: "456 Oak Ave, Metropolis",
      }),
    };
    instances[0].dispatchEvent(event);

    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalledWith("456 Oak Ave, Metropolis");
    });
  });

  it("does not call onChange when the selected place has no formatted address", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    const event = new Event("gmp-select") as Event & { placePrediction: unknown };
    event.placePrediction = {
      toPlace: () => ({
        fetchFields: vi.fn().mockResolvedValue(undefined),
        formattedAddress: undefined,
      }),
    };
    instances[0].dispatchEvent(event);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("saves manually typed text even if no suggestion is selected", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    instances[0].value = "123 Typed St";
    instances[0].dispatchEvent(new Event("input"));

    expect(onChange).toHaveBeenCalledWith("123 Typed St");
  });

  it("ignores an empty, synthetic 'input' event so a blur-clear doesn't erase a saved address", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    instances[0].value = "";
    instances[0].dispatchEvent(new Event("input"));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("saves it when the user actually clears the address with backspace", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="123 Main St" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    // A real keystroke in the browser dispatches an InputEvent, not a plain
    // Event — that's what distinguishes a genuine user edit from the
    // widget's own synthetic revert-on-blur.
    instances[0].value = "";
    instances[0].dispatchEvent(
      new InputEvent("input", { inputType: "deleteContentBackward" })
    );

    expect(onChange).toHaveBeenCalledWith("");
  });

  it("saves it when the user clicks the widget's own clear (x) button", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="123 Main St" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    // The widget's built-in clear button empties its value without firing
    // any "input" event at all — only a "click" that bubbles out of its
    // (closed) shadow root. That's the only signal available to notice it.
    instances[0].value = "";
    instances[0].dispatchEvent(new Event("click", { bubbles: true }));

    expect(onChange).toHaveBeenCalledWith("");
  });

  it("does not call onChange on an ordinary click that doesn't change the value", async () => {
    const { default: AddressField } = await import("./AddressField");
    const onChange = vi.fn();
    render(<AddressField value="123 Main St" onChange={onChange} />);

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });

    instances[0].value = "123 Main St";
    instances[0].dispatchEvent(new Event("click", { bubbles: true }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not render an element if unmounted before the places library resolves", async () => {
    let resolveImportLibrary: (lib: unknown) => void = () => {};
    importLibraryMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveImportLibrary = resolve;
        })
    );

    const { default: AddressField } = await import("./AddressField");
    const { unmount } = render(<AddressField value="" onChange={() => {}} />);
    unmount();

    resolveImportLibrary({ PlaceAutocompleteElement: placeAutocompleteElementCtor });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(instances).toHaveLength(0);
  });

  it("removes its event listener and element from the DOM on unmount", async () => {
    const { default: AddressField } = await import("./AddressField");
    const { unmount, container } = render(
      <AddressField value="" onChange={() => {}} />
    );

    await vi.waitFor(() => {
      expect(instances).toHaveLength(1);
    });
    const removeEventListenerSpy = vi.spyOn(instances[0], "removeEventListener");

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith("gmp-select", expect.any(Function));
    expect(container.contains(instances[0])).toBe(false);
  });
});
