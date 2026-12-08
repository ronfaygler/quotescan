import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SurveyForm from "./SurveyForm";
import { decodeVin } from "@/lib/decode-vin";
import { COVERAGE_DESCRIPTIONS, COVERAGE_OPTIONS } from "@/lib/survey-types";
import { TERMS_VERSION } from "@/lib/terms-of-service";
import { loadDraft, saveDraft } from "@/lib/survey-draft";

vi.mock("@/lib/decode-vin", () => ({
  decodeVin: vi.fn(),
}));

// Mirrors the real production AddressField (the Google Places widget branch,
// which has no native `required` support) rather than its plain-input
// fallback, so SurveyForm's own manual address check is what's under test.
const preloadGooglePlacesLibraryMock = vi.hoisted(() => vi.fn());

vi.mock("./AddressField", () => ({
  default: ({
    id,
    value,
    onChange,
    invalid,
  }: {
    id?: string;
    value: string;
    onChange: (v: string) => void;
    invalid?: boolean;
  }) => (
    <input
      id={id}
      data-invalid={invalid ? "true" : "false"}
      placeholder="Street address, city, state, ZIP"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
  preloadGooglePlacesLibrary: preloadGooglePlacesLibraryMock,
}));

const decodeVinMock = vi.mocked(decodeVin);

const turnstileOnVerifyRef = vi.hoisted(() => ({
  current: null as ((token: string) => void) | null,
}));

vi.mock("./TurnstileWidget", () => ({
  default: ({ onVerify }: { onVerify: (token: string) => void }) => {
    turnstileOnVerifyRef.current = onVerify;
    return <div data-testid="turnstile-widget" />;
  },
}));

// Step 1 is now just contact info + consent; address moved to step 2.
async function fillStep1(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("First name"), "Jane");
  await user.type(screen.getByLabelText("Last name"), "Doe");
  await user.type(screen.getByLabelText("Email"), "jane@example.com");
  await user.type(screen.getByLabelText("Phone"), "5551234567");
  await user.click(screen.getByLabelText(/I agree to the Terms of Use/));
}

async function goToStep2(user: ReturnType<typeof userEvent.setup>) {
  await fillStep1(user);
  await user.click(screen.getByRole("button", { name: "Next" }));
}

async function fillAddress(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    screen.getByPlaceholderText(/street address/i),
    "123 Main St"
  );
}

async function fillDateOfBirth(
  user: ReturnType<typeof userEvent.setup>,
  { month = "01", day = "01", year = "1990" } = {}
) {
  await user.selectOptions(screen.getByLabelText("Month"), month);
  await user.selectOptions(screen.getByLabelText("Day"), day);
  await user.selectOptions(screen.getByLabelText("Year"), year);
}

// Step 2's required fields (address + primary driver details) must be filled
// for the form's validation to let the "Next" submit through.
async function goToStep3(user: ReturnType<typeof userEvent.setup>) {
  await goToStep2(user);
  await fillAddress(user);
  await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
  await fillDateOfBirth(user);
  await user.type(screen.getByLabelText("Driver license number"), "D123");
  await user.click(screen.getByRole("button", { name: "Next" }));
}

async function fillVehicle(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Year"), "2020");
  await user.type(screen.getByLabelText("Make"), "Honda");
  await user.type(screen.getByLabelText("Model"), "Accord");
  await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");
}

describe("SurveyForm", () => {
  beforeEach(() => {
    decodeVinMock.mockReset();
    preloadGooglePlacesLibraryMock.mockReset();
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    localStorage.clear();
    turnstileOnVerifyRef.current = null;
  });

  it("renders step 1 fields on initial render, with no address field", () => {
    render(<SurveyForm businessId="test-business" />);

    expect(screen.getByLabelText("First name")).toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toBeInTheDocument();
    expect(screen.getByLabelText(/I agree to the Terms of Use/)).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText(/street address/i)
    ).not.toBeInTheDocument();
  });

  it("preloads the Google Places library on mount, before the address field on step 2 is reached", () => {
    render(<SurveyForm businessId="test-business" />);

    expect(preloadGooglePlacesLibraryMock).toHaveBeenCalled();
  });

  it("shows the terms of use text in a modal without checking the box", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.click(screen.getByRole("button", { name: /view terms of use/i }));

    expect(
      screen.getByRole("dialog", { name: /terms of use/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/I agree to the Terms of Use/)).not.toBeChecked();
  });

  it("also opens the terms of use modal when the blue link text itself is clicked", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.click(screen.getByRole("button", { name: "Terms of Use" }));

    expect(
      screen.getByRole("dialog", { name: /terms of use/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/I agree to the Terms of Use/)).not.toBeChecked();
  });

  it("renders the terms of use modal about 50% wider than a standard info modal", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.click(screen.getByRole("button", { name: "Terms of Use" }));

    expect(screen.getByRole("dialog", { name: /terms of use/i })).toHaveClass(
      "max-w-xl"
    );
  });

  it("disables the Back button on step 1", () => {
    render(<SurveyForm businessId="test-business" />);

    expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
  });

  it("formats phone number input as the user types", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.type(screen.getByLabelText("Phone"), "5551234567");

    expect(screen.getByLabelText("Phone")).toHaveValue("(555) 123-4567");
  });

  it("shows the specific problem for only the first invalid field", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("First name is required.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Date of birth")).not.toBeInTheDocument();
  });

  it("updates the message to the next problem field once the first is fixed", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("First name is required.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("First name"), "Jane");
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Last name is required.")).toBeInTheDocument();
  });

  it("requires accepting the terms of service before leaving step 1", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await user.type(screen.getByLabelText("First name"), "Jane");
    await user.type(screen.getByLabelText("Last name"), "Doe");
    await user.type(screen.getByLabelText("Email"), "jane@example.com");
    await user.type(screen.getByLabelText("Phone"), "5551234567");

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText(/Terms of Use is required\./)).toBeInTheDocument();
    expect(screen.queryByLabelText("Date of birth")).not.toBeInTheDocument();
  });

  it("rejects an incomplete phone number", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await user.type(screen.getByLabelText("First name"), "Jane");
    await user.type(screen.getByLabelText("Last name"), "Doe");
    await user.type(screen.getByLabelText("Email"), "jane@example.com");
    await user.type(screen.getByLabelText("Phone"), "555");

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Enter a valid phone.")).toBeInTheDocument();
  });

  it("allows leaving the driver license number blank, since it's optional", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await fillAddress(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await fillDateOfBirth(user);
    // Driver license number is intentionally left blank.

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(
      screen.queryByText(/license number is required/i)
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Year")).toBeInTheDocument();
  });

  it("blocks progression to step 3 and shows a message when the address is left empty", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    expect(
      screen.getByPlaceholderText(/street address/i)
    ).toHaveAttribute("data-invalid", "false");
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await fillDateOfBirth(user);
    await user.type(screen.getByLabelText("Driver license number"), "D123");

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Address is required.")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/street address/i)
    ).toHaveAttribute("data-invalid", "true");
    expect(
      screen.queryByLabelText("VIN (optional)")
    ).not.toBeInTheDocument();
  });

  it("reports the missing address before any other empty step-2 field", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    // Nothing else on step 2 is filled in either (years licensed, date of
    // birth, license number are all still empty), yet address must win.
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Address is required.")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/street address/i)
    ).toHaveAttribute("data-invalid", "true");
  });

  it("names the actual missing field (Day), not a generic message, when only the day of birth is left unfilled", async () => {
    const user = userEvent.setup();
    const { container } = render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await fillAddress(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await user.selectOptions(screen.getByLabelText("Month"), "01");
    // Day and Year are both left at their placeholder.
    await user.type(screen.getByLabelText("Driver license number"), "D123");

    await user.click(screen.getByRole("button", { name: "Next" }));

    const message = container.querySelector("p.text-red-600")?.textContent;
    expect(message).toBe("Day is required.");
  });

  it("names the actual missing field (Year), not a generic message, when only the year of birth is left unfilled", async () => {
    const user = userEvent.setup();
    const { container } = render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await fillAddress(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await user.selectOptions(screen.getByLabelText("Month"), "01");
    await user.selectOptions(screen.getByLabelText("Day"), "01");
    // Year is left at its placeholder.
    await user.type(screen.getByLabelText("Driver license number"), "D123");

    await user.click(screen.getByRole("button", { name: "Next" }));

    const message = container.querySelector("p.text-red-600")?.textContent;
    expect(message).toBe("Year is required.");
  });

  it("clears the address-invalid styling once an address is entered", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await fillDateOfBirth(user);
    await user.type(screen.getByLabelText("Driver license number"), "D123");
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByPlaceholderText(/street address/i)
    ).toHaveAttribute("data-invalid", "true");

    await fillAddress(user);
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(
      screen.getByLabelText("VIN (optional)")
    ).toBeInTheDocument();
  });

  it("clears the validation message once the step is completed successfully", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await user.click(screen.getByRole("button", { name: "Next" }));

    await goToStep2(user);

    expect(screen.queryByText(/is required\./)).not.toBeInTheDocument();
  });

  it("moves to step 2 when Next is clicked, and back to step 1 with Back", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep2(user);
    expect(screen.getByLabelText("Date of birth")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("First name")).toBeInTheDocument();
  });

  it("shows the primary driver's name as the first driver's heading on step 2", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep2(user);

    expect(screen.getByText("Jane Doe (you)")).toBeInTheDocument();
  });

  it("notes that the address must be in the USA", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    expect(screen.getByText(/addresses in the usa/i)).toBeInTheDocument();
  });

  it("offers a 'less than 1' years-licensed option", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    await user.selectOptions(screen.getByLabelText("Years licensed"), "<1");

    expect(screen.getByLabelText("Years licensed")).toHaveValue("<1");
  });

  it("offers birth years back to 1900", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    const years = within(screen.getByLabelText("Year")).getAllByRole("option");

    expect(years[years.length - 1]).toHaveValue("1900");
  });

  it("adds and removes an additional driver on step 2", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    expect(screen.getByText("Driver 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove driver" }));
    expect(screen.queryByText("Driver 2")).not.toBeInTheDocument();
  });

  it("shows a free-text field when 'Other' relationship is selected for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.selectOptions(screen.getByLabelText("Relationship"), "Other");

    expect(
      screen.getByPlaceholderText("Please specify")
    ).toBeInTheDocument();
  });

  it("lets the user type a custom relationship after selecting 'Other'", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    await user.selectOptions(screen.getByLabelText("Relationship"), "Other");

    await user.type(screen.getByPlaceholderText("Please specify"), "Cousin");

    expect(screen.getByPlaceholderText("Please specify")).toHaveValue(
      "Cousin"
    );
  });

  it("sets a standard (non-Other) relationship for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.selectOptions(screen.getByLabelText("Relationship"), "Spouse");

    expect(screen.getByLabelText("Relationship")).toHaveValue("Spouse");
    expect(screen.queryByPlaceholderText("Please specify")).not.toBeInTheDocument();
  });

  it("reports the custom relationship as missing, not some other driver-2 field, when 'Other' is selected but left blank", async () => {
    const user = userEvent.setup();
    const { container } = render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await fillAddress(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await fillDateOfBirth(user);
    await user.type(screen.getByLabelText("Driver license number"), "D123");

    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    await user.type(screen.getByLabelText("Full name"), "John Smith");
    await user.selectOptions(screen.getByLabelText("Relationship"), "Other");
    // The "Please specify" text is left blank — never typed into.

    const driver2 = screen.getByText("Driver 2").closest("div")!;
    await user.selectOptions(within(driver2).getByLabelText("Years licensed"), "5+");
    await user.selectOptions(within(driver2).getByLabelText("Month"), "01");
    await user.selectOptions(within(driver2).getByLabelText("Day"), "01");
    await user.selectOptions(within(driver2).getByLabelText("Year"), "1990");
    await user.type(within(driver2).getByLabelText("Driver license number"), "D456");

    await user.click(screen.getByRole("button", { name: "Next" }));

    const message = container.querySelector("p.text-red-600")?.textContent;
    expect(message).toBe("Other Relationship is required.");
  });

  it("reports the relationship as missing, not some other field, when its custom 'Other' text is typed then fully erased", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await fillAddress(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await fillDateOfBirth(user);
    await user.type(screen.getByLabelText("Driver license number"), "D123");

    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    await user.type(screen.getByLabelText("Full name"), "John Smith");
    await user.selectOptions(screen.getByLabelText("Relationship"), "Other");
    await user.type(screen.getByPlaceholderText("Please specify"), "Cousin");
    await user.clear(screen.getByPlaceholderText("Please specify"));

    const driver2 = screen.getByText("Driver 2").closest("div")!;
    await user.selectOptions(within(driver2).getByLabelText("Years licensed"), "5+");
    await user.selectOptions(within(driver2).getByLabelText("Month"), "01");
    await user.selectOptions(within(driver2).getByLabelText("Day"), "01");
    await user.selectOptions(within(driver2).getByLabelText("Year"), "1990");
    await user.type(within(driver2).getByLabelText("Driver license number"), "D456");

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Relationship is required.")).toBeInTheDocument();
  });

  it("fills in the full name field for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.type(screen.getByLabelText("Full name"), "John Smith");

    expect(screen.getByLabelText("Full name")).toHaveValue("John Smith");
  });

  it("rejects an additional driver's full name containing digits, the same as the last name field", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await fillAddress(user);
    await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
    await fillDateOfBirth(user);
    await user.type(screen.getByLabelText("Driver license number"), "D123");

    await user.click(screen.getByRole("button", { name: "+ Add driver" }));
    await user.type(screen.getByLabelText("Full name"), "J0hn Smith");

    const driver2 = screen.getByText("Driver 2").closest("div")!;
    await user.selectOptions(within(driver2).getByLabelText("Relationship"), "Spouse");
    await user.selectOptions(within(driver2).getByLabelText("Years licensed"), "5+");
    await user.selectOptions(within(driver2).getByLabelText("Month"), "01");
    await user.selectOptions(within(driver2).getByLabelText("Day"), "01");
    await user.selectOptions(within(driver2).getByLabelText("Year"), "1990");
    await user.type(within(driver2).getByLabelText("Driver license number"), "D456");

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText("Enter a valid full name.")).toBeInTheDocument();
  });

  it("moves to step 3 with the vehicle fields", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep3(user);

    expect(screen.getByLabelText("VIN (optional)")).toBeInTheDocument();
    expect(screen.getByLabelText("Coverage")).toBeInTheDocument();
  });

  it("explains every coverage option from an info button next to Coverage", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.click(
      screen.getByRole("button", { name: "What do the coverage options mean?" })
    );

    const dialog = screen.getByRole("dialog", { name: "Coverage options" });
    for (const option of COVERAGE_OPTIONS) {
      expect(dialog).toHaveTextContent(COVERAGE_DESCRIPTIONS[option]);
    }
  });

  it("labels the 'Basic' coverage option as the cheapest, without changing its submitted value", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    const select = screen.getByLabelText("Coverage") as HTMLSelectElement;
    const basicOption = within(select).getByText("Basic (Cheapest)") as HTMLOptionElement;

    expect(basicOption.value).toBe("Basic");
  });

  it("uppercases VIN input as it is typed", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("VIN (optional)"), "1hgcm82633a00435");

    expect(screen.getByLabelText("VIN (optional)")).toHaveValue("1HGCM82633A00435");
  });

  it("decodes the VIN and fills year/make/model once 17 characters are entered", async () => {
    decodeVinMock.mockResolvedValue({
      year: "2003",
      make: "HONDA",
      model: "Accord",
    });
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("VIN (optional)"), "1hgcm82633a004352");

    expect(decodeVinMock).toHaveBeenCalledWith("1HGCM82633A004352");
    await waitFor(() =>
      expect(screen.getByLabelText("Year")).toHaveValue("2003")
    );
    expect(screen.getByLabelText("Make")).toHaveValue("Honda");
    expect(screen.getByLabelText("Model")).toHaveValue("Accord");
  });

  it("does not overwrite year/make/model when VIN decoding fails", async () => {
    decodeVinMock.mockResolvedValue(null);
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("VIN (optional)"), "1hgcm82633a004352");

    await waitFor(() => expect(decodeVinMock).toHaveBeenCalled());
    expect(screen.getByLabelText("Year")).toHaveValue("");
  });

  it("lets the user manually edit year, make, and model", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.type(screen.getByLabelText("Year"), "2020");
    await user.type(screen.getByLabelText("Make"), "Ford");
    await user.type(screen.getByLabelText("Model"), "Focus");

    expect(screen.getByLabelText("Year")).toHaveValue("2020");
    expect(screen.getByLabelText("Make")).toHaveValue("Ford");
    expect(screen.getByLabelText("Model")).toHaveValue("Focus");
  });

  it("adds and removes an additional vehicle on step 3", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);

    await user.click(screen.getByRole("button", { name: "+ Add vehicle" }));
    expect(screen.getByText("Vehicle 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove vehicle" }));
    expect(screen.queryByText("Vehicle 2")).not.toBeInTheDocument();
  });

  it("only updates the edited vehicle, leaving other vehicles unchanged", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await user.type(screen.getByLabelText("Make"), "Ford");
    await user.click(screen.getByRole("button", { name: "+ Add vehicle" }));

    const makeInputs = screen.getAllByLabelText("Make");
    await user.type(makeInputs[1], "Toyota");

    expect(makeInputs[0]).toHaveValue("Ford");
    expect(makeInputs[1]).toHaveValue("Toyota");
  });

  it("blocks submission and reports the problem when make is left empty", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await user.type(screen.getByLabelText("Year"), "2020");
    await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(screen.getByText("Make is required.")).toBeInTheDocument();
    expect(screen.queryByText("Thank you!")).not.toBeInTheDocument();
  });

  describe("input validation", () => {
    async function submitVehicle(
      user: ReturnType<typeof userEvent.setup>,
      overrides: { vin?: string; year?: string; make?: string; model?: string } = {}
    ) {
      const { vin = "", year = "2020", make = "Honda", model = "Accord" } = overrides;
      await goToStep3(user);
      if (vin) await user.type(screen.getByLabelText("VIN (optional)"), vin);
      await user.type(screen.getByLabelText("Year"), year);
      await user.type(screen.getByLabelText("Make"), make);
      await user.type(screen.getByLabelText("Model"), model);
      await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");
      await user.click(screen.getByRole("button", { name: "Submit" }));
    }

    it("rejects a vehicle year outside 1900 to next year, explaining the valid range", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      const nextYear = new Date().getFullYear() + 1;

      await submitVehicle(user, { year: "356" });

      expect(
        screen.getByText(`Enter a valid year (1900–${nextYear}).`)
      ).toBeInTheDocument();
      expect(screen.queryByText("Thank you!")).not.toBeInTheDocument();
    });

    it("rejects a make that isn't on the list", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);

      await submitVehicle(user, { make: "te" });

      expect(screen.getByText("Enter a valid make.")).toBeInTheDocument();
    });

    it("rejects a model made of symbols", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);

      await submitVehicle(user, { model: "!!!" });

      expect(screen.getByText("Enter a valid model.")).toBeInTheDocument();
    });

    it("rejects a VIN whose check digit doesn't match", async () => {
      decodeVinMock.mockResolvedValue(null);
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);

      await submitVehicle(user, { vin: "1HGCM82633A004353" });

      expect(screen.getByText("Enter a valid VIN.")).toBeInTheDocument();
    });

    it("submits a make picked from the dropdown, and one entered under Other", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await user.type(screen.getByLabelText("Year"), "2020");
      await user.type(screen.getByLabelText("Make"), "mer");
      await user.click(screen.getByRole("option", { name: "Mercedes-Benz" }));
      await user.type(screen.getByLabelText("Model"), "C300");
      await user.selectOptions(screen.getByLabelText("Coverage"), "Basic");
      await user.click(screen.getByRole("button", { name: "+ Add vehicle" }));

      const makes = screen.getAllByLabelText("Make");
      await user.type(screen.getAllByLabelText("Year")[1], "1966");
      await user.click(makes[1]);
      await user.click(screen.getByRole("option", { name: "Other" }));
      await user.type(screen.getByLabelText("Other make"), "Shelby");
      await user.type(screen.getAllByLabelText("Model")[1], "GT350");
      await user.selectOptions(screen.getAllByLabelText("Coverage")[1], "Basic");
      await user.click(screen.getByRole("button", { name: "Submit" }));

      await waitFor(() => expect(screen.getByText("Thank you!")).toBeInTheDocument());
      const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
      expect(body.vehicles.map((v: { make: string }) => v.make)).toEqual([
        "Mercedes-Benz",
        "Shelby",
      ]);
    });

    it("rejects a driver license number that's too short", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);
      await user.type(screen.getByLabelText("Driver license number"), "D1");

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid driver license number.")).toBeInTheDocument();
    });

    it("offers a License state dropdown with all 50 states and International, set to California", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);

      const state = screen.getByLabelText("License state");
      expect(state).toHaveValue("California");
      const options = within(state).getAllByRole("option").map((o) => o.textContent);
      expect(options).toHaveLength(51);
      expect(options.at(-1)).toBe("International");
    });

    it("submits each driver's license state", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await user.selectOptions(screen.getByLabelText("License state"), "Nevada");
      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);
      await user.type(screen.getByLabelText("Driver license number"), "D123");
      await user.click(screen.getByRole("button", { name: "Next" }));
      await fillVehicle(user);

      await user.click(screen.getByRole("button", { name: "Submit" }));

      await waitFor(() => expect(screen.getByText("Thank you!")).toBeInTheDocument());
      const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
      expect(body.drivers[0].licenseState).toBe("Nevada");
    });

    it("allows longer license numbers for International, but caps US states at 13 characters", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      const license = screen.getByLabelText("Driver license number");

      await user.type(license, "AB12345678901234");
      expect(license).toHaveValue("AB12345678901");

      await user.clear(license);
      await user.selectOptions(screen.getByLabelText("License state"), "International");
      await user.type(license, "AB12345678901234");
      expect(license).toHaveValue("AB12345678901234");

      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(screen.getByLabelText("VIN (optional)")).toBeInTheDocument();
    });

    it("rejects a long international number once the state is switched back to a US state", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await user.selectOptions(screen.getByLabelText("License state"), "International");
      await user.type(screen.getByLabelText("Driver license number"), "AB12345678901234");
      await user.selectOptions(screen.getByLabelText("License state"), "California");
      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid driver license number.")).toBeInTheDocument();
    });

    it("uppercases the license number and drops spaces and dashes as it's typed", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);

      await user.type(screen.getByLabelText("Driver license number"), "a123-45 67");

      expect(screen.getByLabelText("Driver license number")).toHaveValue("A1234567");
    });

    it("rejects a first name containing digits", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await user.type(screen.getByLabelText("First name"), "J4ne");
      await user.type(screen.getByLabelText("Last name"), "Doe");
      await user.type(screen.getByLabelText("Email"), "jane@example.com");
      await user.type(screen.getByLabelText("Phone"), "5551234567");
      await user.click(screen.getByLabelText(/I agree to the Terms of Use/));

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid first name.")).toBeInTheDocument();
    });

    it("rejects a first name with non-English letters", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await user.type(screen.getByLabelText("First name"), "José");
      await user.type(screen.getByLabelText("Last name"), "Doe");
      await user.type(screen.getByLabelText("Email"), "jane@example.com");
      await user.type(screen.getByLabelText("Phone"), "5551234567");
      await user.click(screen.getByLabelText(/I agree to the Terms of Use/));

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid first name.")).toBeInTheDocument();
    });

    it("rejects a last name with non-English letters, same as the first name", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await user.type(screen.getByLabelText("First name"), "Jane");
      await user.type(screen.getByLabelText("Last name"), "José");
      await user.type(screen.getByLabelText("Email"), "jane@example.com");
      await user.type(screen.getByLabelText("Phone"), "5551234567");
      await user.click(screen.getByLabelText(/I agree to the Terms of Use/));

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid last name.")).toBeInTheDocument();
    });

    it("rejects a first or last name shorter than 2 characters", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await user.type(screen.getByLabelText("First name"), "J");
      await user.type(screen.getByLabelText("Last name"), "Doe");
      await user.type(screen.getByLabelText("Email"), "jane@example.com");
      await user.type(screen.getByLabelText("Phone"), "5551234567");
      await user.click(screen.getByLabelText(/I agree to the Terms of Use/));

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid first name.")).toBeInTheDocument();
    });
  });

  it("submits successfully without a VIN, as long as year/make/model are filled", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Thank you!")).toBeInTheDocument()
    );
    const body = JSON.parse(
      (fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body
    );
    expect(body.vehicles[0].vin).toBe("");
  });

  it("submits the full payload and shows a thank-you message on success", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);

    await goToStep3(user);
    await user.type(screen.getByLabelText("VIN (optional)"), "1HGCM82633A004352");
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Thank you!")).toBeInTheDocument()
    );

    expect(fetch).toHaveBeenCalledWith(
      "/api/submit-survey",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })
    );
    const body = JSON.parse(
      (fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body
    );
    expect(body.businessId).toBe("test-business");
    expect(body.primaryDriver.firstName).toBe("Jane");
    expect(body.primaryDriver.phone).toBe("(555) 123-4567");
    expect(body.primaryDriver.address).toBe("123 Main St");
    expect(body.vehicles[0].vin).toBe("1HGCM82633A004352");
    expect(body.acceptedTerms).toBe(true);
    expect(body.termsVersion).toBe(TERMS_VERSION);
  });

  it("does not require a Turnstile token when no site key is configured", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
  });

  describe("with Turnstile configured", () => {
    beforeEach(() => {
      vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");
    });

    it("disables Submit until the Turnstile widget reports a token", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await fillVehicle(user);

      expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

      turnstileOnVerifyRef.current!("solved-token");

      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled()
      );
    });

    it("includes the Turnstile token in the submitted payload", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await fillVehicle(user);
      turnstileOnVerifyRef.current!("solved-token");
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled()
      );

      await user.click(screen.getByRole("button", { name: "Submit" }));

      await waitFor(() =>
        expect(screen.getByText("Thank you!")).toBeInTheDocument()
      );
      const body = JSON.parse(
        (fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body
      );
      expect(body.turnstileToken).toBe("solved-token");
    });

    it("disables Submit again once the challenge expires", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await fillVehicle(user);
      turnstileOnVerifyRef.current!("solved-token");
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled()
      );

      turnstileOnVerifyRef.current!("");

      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled()
      );
    });
  });

  it("shows the server's specific error message when submission fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ error: "Failed to send email" }),
      })
    );
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Failed to send email")).toBeInTheDocument()
    );
    expect(screen.queryByText("Thank you!")).not.toBeInTheDocument();
  });

  it("falls back to a status-based message when the server gives no error text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) })
    );
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Submission failed (500).")).toBeInTheDocument()
    );
  });

  it("falls back to a status-based message when the error response isn't valid JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => {
          throw new Error("not json");
        },
      })
    );
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Submission failed (502).")).toBeInTheDocument()
    );
  });

  it("shows a network error message when the request throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(
        screen.getByText(
          "Network error. Please check your connection and try again."
        )
      ).toBeInTheDocument()
    );
  });

  it("disables the submit button and shows 'Submitting...' while the request is in flight", async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
      )
    );
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep3(user);
    await fillVehicle(user);

    await user.click(screen.getByRole("button", { name: "Submit" }));

    const submitButton = screen.getByRole("button", { name: "Submitting..." });
    expect(submitButton).toBeDisabled();

    resolveFetch({ ok: true, json: async () => ({ ok: true }) });
    await waitFor(() =>
      expect(screen.getByText("Thank you!")).toBeInTheDocument()
    );
  });

  describe("friend referral", () => {
    it("hides the friend's name field until the referral checkbox is checked", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);

      expect(
        screen.queryByPlaceholderText("Friend's Full Name")
      ).not.toBeInTheDocument();

      await user.click(
        screen.getByLabelText("Did you hear about us from a friend?")
      );

      expect(
        screen.getByPlaceholderText("Friend's Full Name")
      ).toBeInTheDocument();
    });

    it("requires the friend's name once the referral checkbox is checked", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);
      await user.type(screen.getByLabelText("Driver license number"), "D123");
      await user.click(
        screen.getByLabelText("Did you hear about us from a friend?")
      );

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Friend's full name is required.")).toBeInTheDocument();
    });

    it("submits the friend's name when the referral checkbox is checked", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);
      await user.type(screen.getByLabelText("Driver license number"), "D123");
      await user.click(
        screen.getByLabelText("Did you hear about us from a friend?")
      );
      await user.type(
        screen.getByPlaceholderText("Friend's Full Name"),
        "Alex Smith"
      );
      await user.click(screen.getByRole("button", { name: "Next" }));
      await fillVehicle(user);

      await user.click(screen.getByRole("button", { name: "Submit" }));

      await waitFor(() => expect(screen.getByText("Thank you!")).toBeInTheDocument());
      const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
      expect(body.referralFriendName).toBe("Alex Smith");
    });

    it("blames the empty friend's-name field, not the address, when both are empty", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await user.click(
        screen.getByLabelText("Did you hear about us from a friend?")
      );
      // Address and the friend's name are both left empty.

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Friend's full name is required.")).toBeInTheDocument();
      expect(screen.queryByText("Address is required.")).not.toBeInTheDocument();
    });

    it("rejects a friend's full name containing digits, the same as the last name field", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await fillAddress(user);
      await user.selectOptions(screen.getByLabelText("Years licensed"), "5+");
      await fillDateOfBirth(user);
      await user.type(screen.getByLabelText("Driver license number"), "D123");
      await user.click(
        screen.getByLabelText("Did you hear about us from a friend?")
      );
      await user.type(
        screen.getByPlaceholderText("Friend's Full Name"),
        "Al3x Smith"
      );

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(screen.getByText("Enter a valid friend's full name.")).toBeInTheDocument();
    });

    it("doesn't blame the friend's-name field for an unrelated empty field further down the form", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep2(user);
      await fillAddress(user);
      await user.click(
        screen.getByLabelText("Did you hear about us from a friend?")
      );
      await user.type(
        screen.getByPlaceholderText("Friend's Full Name"),
        "Alex Smith"
      );
      // Years licensed, date of birth, etc. are all left empty.

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(
        screen.queryByText("Friend's full name is required.")
      ).not.toBeInTheDocument();
    });

    it("submits an empty referral friend name when the checkbox is left unchecked", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await fillVehicle(user);

      await user.click(screen.getByRole("button", { name: "Submit" }));

      await waitFor(() => expect(screen.getByText("Thank you!")).toBeInTheDocument());
      const body = JSON.parse((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
      expect(body.referralFriendName).toBe("");
    });
  });

  describe("save & resume", () => {
    const draftPrimaryDriver = {
      firstName: "Resumed",
      lastName: "User",
      address: "456 Oak Ave",
      email: "resumed@example.com",
      phone: "(555) 987-6543",
    };
    const draftDrivers = [
      {
        fullName: "",
        relationship: "",
        dateOfBirth: "1990-01-01",
        licenseState: "California",
        licenseNumber: "D123",
        yearsLicensed: "5+" as const,
      },
    ];
    const draftVehicles = [
      { vin: "", year: "2020", make: "Honda", model: "Accord", coverage: "Basic" as const },
    ];

    it("shows no resume dialog and renders step 1 immediately when there is no saved draft", () => {
      render(<SurveyForm businessId="test-business" />);

      expect(screen.queryByRole("dialog", { name: /resume/i })).not.toBeInTheDocument();
      expect(screen.getByLabelText("First name")).toBeInTheDocument();
    });

    it("shows a blocking resume dialog when a saved draft exists, hiding the form fields underneath", () => {
      saveDraft("test-business", {
        step: 1,
        primaryDriver: draftPrimaryDriver,
        acceptedTerms: true,
        drivers: draftDrivers,
        vehicles: draftVehicles,
      });

      render(<SurveyForm businessId="test-business" />);

      expect(screen.getByRole("dialog", { name: /resume/i })).toBeInTheDocument();
      expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
    });

    it("does not show the dialog, and silently drops the draft, once it is older than 7 days", () => {
      saveDraft("test-business", {
        step: 1,
        primaryDriver: draftPrimaryDriver,
        acceptedTerms: true,
        drivers: draftDrivers,
        vehicles: draftVehicles,
      });
      const key = "quotescan:survey-draft:test-business";
      const stored = JSON.parse(localStorage.getItem(key)!);
      stored.savedAt = Date.now() - 8 * 24 * 60 * 60 * 1000;
      localStorage.setItem(key, JSON.stringify(stored));

      render(<SurveyForm businessId="test-business" />);

      expect(screen.queryByRole("dialog", { name: /resume/i })).not.toBeInTheDocument();
      expect(screen.getByLabelText("First name")).toBeInTheDocument();
    });

    it("Resume hydrates step 1 field values from the draft", async () => {
      const user = userEvent.setup();
      saveDraft("test-business", {
        step: 1,
        primaryDriver: draftPrimaryDriver,
        acceptedTerms: true,
        drivers: draftDrivers,
        vehicles: draftVehicles,
      });
      render(<SurveyForm businessId="test-business" />);

      await user.click(screen.getByRole("button", { name: /resume/i }));

      expect(screen.getByLabelText("First name")).toHaveValue("Resumed");
      expect(screen.getByLabelText("Email")).toHaveValue("resumed@example.com");
    });

    it("Resume hydrates the saved step, jumping straight to step 3", async () => {
      const user = userEvent.setup();
      saveDraft("test-business", {
        step: 3,
        primaryDriver: draftPrimaryDriver,
        acceptedTerms: true,
        drivers: draftDrivers,
        vehicles: draftVehicles,
      });
      render(<SurveyForm businessId="test-business" />);

      await user.click(screen.getByRole("button", { name: /resume/i }));

      expect(screen.getByLabelText("Make")).toHaveValue("Honda");
      expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
    });

    it("Start Over clears the stored draft and shows an empty step 1", async () => {
      const user = userEvent.setup();
      saveDraft("test-business", {
        step: 2,
        primaryDriver: draftPrimaryDriver,
        acceptedTerms: true,
        drivers: draftDrivers,
        vehicles: draftVehicles,
      });
      render(<SurveyForm businessId="test-business" />);

      await user.click(screen.getByRole("button", { name: /start over/i }));

      expect(screen.getByLabelText("First name")).toHaveValue("");
      expect(loadDraft("test-business")).toBeNull();
    });

    it("autosaves progress as the user fills in fields and moves between steps", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);

      await goToStep2(user);

      await waitFor(() => {
        const draft = loadDraft("test-business");
        expect(draft?.step).toBe(2);
        expect(draft?.primaryDriver.firstName).toBe("Jane");
      });
    });

    it("debounces autosave so a keystroke doesn't write immediately", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);

      await user.type(screen.getByLabelText("First name"), "Jane");

      expect(loadDraft("test-business")).toBeNull();

      await waitFor(() =>
        expect(loadDraft("test-business")?.primaryDriver.firstName).toBe("Jane")
      );
    });

    it("clears the saved draft once the form is submitted successfully", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await fillVehicle(user);

      await user.click(screen.getByRole("button", { name: "Submit" }));

      await waitFor(() =>
        expect(screen.getByText("Thank you!")).toBeInTheDocument()
      );
      expect(loadDraft("test-business")).toBeNull();
    });
  });

  describe("leaving via the browser/device back button", () => {
    it("asks for confirmation instead of letting the back button navigate away immediately", async () => {
      render(<SurveyForm businessId="test-business" />);

      window.dispatchEvent(new PopStateEvent("popstate"));

      await waitFor(() =>
        expect(
          screen.getByRole("dialog", { name: "Leave this form?" })
        ).toBeInTheDocument()
      );
    });

    it("stays on the form when the user chooses Stay", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      window.dispatchEvent(new PopStateEvent("popstate"));
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Stay" })).toBeInTheDocument()
      );

      await user.click(screen.getByRole("button", { name: "Stay" }));

      expect(
        screen.queryByRole("dialog", { name: "Leave this form?" })
      ).not.toBeInTheDocument();
      expect(screen.getByLabelText("First name")).toBeInTheDocument();
    });

    it("actually navigates back (past its own guard entry) when the user chooses Leave", async () => {
      const user = userEvent.setup();
      const goSpy = vi.spyOn(window.history, "go").mockImplementation(() => {});
      render(<SurveyForm businessId="test-business" />);
      window.dispatchEvent(new PopStateEvent("popstate"));
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Leave" })).toBeInTheDocument()
      );

      await user.click(screen.getByRole("button", { name: "Leave" }));

      expect(goSpy).toHaveBeenCalledWith(-2);
      goSpy.mockRestore();
    });

    it("does not show the dialog once the form has been submitted", async () => {
      const user = userEvent.setup();
      render(<SurveyForm businessId="test-business" />);
      await goToStep3(user);
      await fillVehicle(user);
      await user.click(screen.getByRole("button", { name: "Submit" }));
      await waitFor(() =>
        expect(screen.getByText("Thank you!")).toBeInTheDocument()
      );

      window.dispatchEvent(new PopStateEvent("popstate"));

      expect(
        screen.queryByRole("dialog", { name: "Leave this form?" })
      ).not.toBeInTheDocument();
    });
  });
});
