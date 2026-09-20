import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeVin } from "./decode-vin";

const VALID_VIN = "1HGCM82633A004352";

describe("decodeVin", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns null immediately for a VIN that is not 17 characters", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const result = await decodeVin("SHORTVIN");

    expect(result).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fetches the NHTSA vPIC API with the given VIN", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        Results: [
          { Variable: "Model Year", Value: "2003" },
          { Variable: "Make", Value: "HONDA" },
          { Variable: "Model", Value: "Accord" },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchSpy);

    const result = await decodeVin(VALID_VIN);

    expect(fetchSpy).toHaveBeenCalledWith(
      `https://vpic.nhtsa.dot.gov/api/vehicles/decodevin/${VALID_VIN}?format=json`
    );
    expect(result).toEqual({ year: "2003", make: "HONDA", model: "Accord" });
  });

  it("returns null when the response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) })
    );

    const result = await decodeVin(VALID_VIN);

    expect(result).toBeNull();
  });

  it("returns null when none of the year/make/model fields are present", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          Results: [
            { Variable: "Model Year", Value: "" },
            { Variable: "Make", Value: null },
          ],
        }),
      })
    );

    const result = await decodeVin(VALID_VIN);

    expect(result).toBeNull();
  });

  it("returns partial data when only some fields are present", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          Results: [{ Variable: "Make", Value: "HONDA" }],
        }),
      })
    );

    const result = await decodeVin(VALID_VIN);

    expect(result).toEqual({ year: "", make: "HONDA", model: "" });
  });

  it("returns null when Results is missing from the response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    );

    const result = await decodeVin(VALID_VIN);

    expect(result).toBeNull();
  });
});
