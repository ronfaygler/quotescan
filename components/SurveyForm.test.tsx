import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SurveyForm from "./SurveyForm";
import { decodeVin } from "@/lib/decode-vin";
import { COVERAGE_DESCRIPTIONS, COVERAGE_OPTIONS } from "@/lib/survey-types";

vi.mock("@/lib/decode-vin", () => ({
  decodeVin: vi.fn(),
}));

// Mirrors the real production AddressField (the Google Places widget branch,
// which has no native `required` support) rather than its plain-input
// fallback, so SurveyForm's own manual address check is what's under test.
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
}));

const decodeVinMock = vi.mocked(decodeVin);

// Step 1 is now just contact info + consent; address moved to step 2.
async function fillStep1(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("First name"), "Jane");
  await user.type(screen.getByLabelText("Last name"), "Doe");
  await user.type(screen.getByLabelText("Email"), "jane@example.com");
  await user.type(screen.getByLabelText("Phone"), "5551234567");
  await user.click(screen.getByLabelText(/תנאי השימוש/));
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
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders step 1 fields on initial render, with no address field", () => {
    render(<SurveyForm businessId="test-business" />);

    expect(screen.getByLabelText("First name")).toBeInTheDocument();
    expect(screen.getByLabelText("Last name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toBeInTheDocument();
    expect(screen.getByLabelText(/תנאי השימוש/)).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText(/street address/i)
    ).not.toBeInTheDocument();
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

    expect(screen.getByText(/תנאי השימוש is required\./)).toBeInTheDocument();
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

  it("offers a 'less than 1' years-licensed option", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);

    await user.selectOptions(screen.getByLabelText("Years licensed"), "<1");

    expect(screen.getByLabelText("Years licensed")).toHaveValue("<1");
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

  it("fills in the full name field for an additional driver", async () => {
    const user = userEvent.setup();
    render(<SurveyForm businessId="test-business" />);
    await goToStep2(user);
    await user.click(screen.getByRole("button", { name: "+ Add driver" }));

    await user.type(screen.getByLabelText("Full name"), "John Smith");

    expect(screen.getByLabelText("Full name")).toHaveValue("John Smith");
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
    expect(screen.getByLabelText("Make")).toHaveValue("HONDA");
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
});
