"use client";

import { useState, type FormEvent } from "react";
import AddressField from "./AddressField";
import { decodeVin } from "@/lib/decode-vin";
import {
  COVERAGE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  YEARS_LICENSED_OPTIONS,
  type Driver,
  type PrimaryDriverInfo,
  type SurveyPayload,
  type Vehicle,
} from "@/lib/survey-types";

const EMPTY_DRIVER: Driver = {
  fullName: "",
  relationship: "",
  dateOfBirth: "",
  licenseNumber: "",
  yearsLicensed: "",
};

const EMPTY_VEHICLE: Vehicle = {
  vin: "",
  year: "",
  make: "",
  model: "",
  coverage: "",
};

function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 10);
  if (digits.length < 4) return digits;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const baseInputClass =
  "w-full rounded-md border border-zinc-300 px-3 py-2 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100";
const labelClass = "block text-sm font-medium text-zinc-700 mb-1";
const today = new Date().toISOString().split("T")[0];

export default function SurveyForm({ businessId }: { businessId: string }) {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);

  const inputClass = showValidation
    ? `${baseInputClass} invalid:border-red-400 invalid:ring-2 invalid:ring-red-100`
    : baseInputClass;

  const [primaryDriver, setPrimaryDriver] = useState<PrimaryDriverInfo>({
    firstName: "",
    lastName: "",
    address: "",
    email: "",
    phone: "",
  });
  const [drivers, setDrivers] = useState<Driver[]>([{ ...EMPTY_DRIVER }]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([{ ...EMPTY_VEHICLE }]);

  function updateDriver(index: number, patch: Partial<Driver>) {
    setDrivers((prev) =>
      prev.map((d, i) => (i === index ? { ...d, ...patch } : d))
    );
  }

  function updateVehicle(index: number, patch: Partial<Vehicle>) {
    setVehicles((prev) =>
      prev.map((v, i) => (i === index ? { ...v, ...patch } : v))
    );
  }

  async function handleVinChange(index: number, vin: string) {
    updateVehicle(index, { vin: vin.toUpperCase() });
    if (vin.length === 17) {
      const decoded = await decodeVin(vin.toUpperCase());
      if (decoded) {
        updateVehicle(index, {
          year: decoded.year,
          make: decoded.make,
          model: decoded.model,
        });
      }
    }
  }

  // The browser only fires "submit" on a valid form — an invalid submission
  // attempt fires non-bubbling "invalid" events on each bad field instead,
  // which is what actually drives the validation UI below.
  function handleInvalid() {
    setShowValidation(true);
  }

  function handleStepSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowValidation(false);
    if (step < 3) {
      setStep((s) => s + 1);
    } else {
      handleSubmit();
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    const payload: SurveyPayload = { businessId, primaryDriver, drivers, vehicles };
    try {
      const res = await fetch("/api/submit-survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Submission failed");
      setSubmitted(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-zinc-900">Thank you!</h2>
        <p className="mt-2 text-zinc-600">
          Your request has been submitted. We&apos;ll be in touch shortly.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleStepSubmit}
      onInvalidCapture={(e) => {
        e.preventDefault();
        handleInvalid();
      }}
    >
      <div className="mb-6 flex gap-2">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`h-1.5 flex-1 rounded-full ${
              s <= step ? "bg-indigo-600" : "bg-zinc-200"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="firstName">First name</label>
            <input
              id="firstName"
              className={inputClass}
              required
              value={primaryDriver.firstName}
              onChange={(e) =>
                setPrimaryDriver((p) => ({ ...p, firstName: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="lastName">Last name</label>
            <input
              id="lastName"
              className={inputClass}
              required
              value={primaryDriver.lastName}
              onChange={(e) =>
                setPrimaryDriver((p) => ({ ...p, lastName: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="address">Address</label>
            <AddressField
              id="address"
              value={primaryDriver.address}
              onChange={(address) => setPrimaryDriver((p) => ({ ...p, address }))}
              required
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className={inputClass}
              required
              value={primaryDriver.email}
              onChange={(e) =>
                setPrimaryDriver((p) => ({ ...p, email: e.target.value }))
              }
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="phone">Phone</label>
            <input
              id="phone"
              type="tel"
              className={inputClass}
              required
              placeholder="(555) 123-4567"
              value={primaryDriver.phone}
              onChange={(e) =>
                setPrimaryDriver((p) => ({ ...p, phone: formatPhone(e.target.value) }))
              }
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          {drivers.map((driver, i) => (
            <div key={i} className="rounded-lg border border-zinc-200 p-4 space-y-4">
              <h3 className="font-medium text-zinc-900">
                {i === 0
                  ? `${primaryDriver.firstName} ${primaryDriver.lastName} (you)`
                  : `Driver ${i + 1}`}
              </h3>

              {i > 0 && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass} htmlFor={`driver-${i}-fullName`}>Full name</label>
                    <input
                      id={`driver-${i}-fullName`}
                      className={inputClass}
                      required
                      value={driver.fullName}
                      onChange={(e) => updateDriver(i, { fullName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor={`driver-${i}-relationship`}>Relationship</label>
                    {(() => {
                      const standardOptions: readonly string[] = RELATIONSHIP_OPTIONS.slice(
                        0,
                        -1
                      );
                      const isOther =
                        driver.relationship !== "" &&
                        !standardOptions.includes(driver.relationship);
                      const selectValue = isOther ? "Other" : driver.relationship;
                      return (
                        <>
                          <select
                            id={`driver-${i}-relationship`}
                            className={inputClass}
                            required
                            value={selectValue}
                            onChange={(e) =>
                              updateDriver(i, {
                                relationship: e.target.value === "Other" ? "Other" : e.target.value,
                              })
                            }
                          >
                            <option value="" disabled>
                              Select
                            </option>
                            {RELATIONSHIP_OPTIONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                          {isOther && (
                            <input
                              className={`${inputClass} mt-2`}
                              required
                              placeholder="Please specify"
                              value={driver.relationship === "Other" ? "" : driver.relationship}
                              onChange={(e) => updateDriver(i, { relationship: e.target.value })}
                            />
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelClass} htmlFor={`driver-${i}-dateOfBirth`}>Date of birth</label>
                  <input
                    id={`driver-${i}-dateOfBirth`}
                    type="date"
                    className={inputClass}
                    required
                    max={today}
                    value={driver.dateOfBirth}
                    onChange={(e) => updateDriver(i, { dateOfBirth: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`driver-${i}-licenseNumber`}>Driver license number</label>
                  <input
                    id={`driver-${i}-licenseNumber`}
                    className={inputClass}
                    required
                    value={driver.licenseNumber}
                    onChange={(e) => updateDriver(i, { licenseNumber: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor={`driver-${i}-yearsLicensed`}>Years licensed</label>
                <select
                  id={`driver-${i}-yearsLicensed`}
                  className={inputClass}
                  required
                  value={driver.yearsLicensed}
                  onChange={(e) =>
                    updateDriver(i, {
                      yearsLicensed: e.target.value as Driver["yearsLicensed"],
                    })
                  }
                >
                  <option value="" disabled>
                    Select
                  </option>
                  {YEARS_LICENSED_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setDrivers((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-sm text-red-600"
                >
                  Remove driver
                </button>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => setDrivers((prev) => [...prev, { ...EMPTY_DRIVER }])}
            className="w-full rounded-md border border-dashed border-zinc-300 py-2 text-sm text-zinc-600 hover:border-indigo-400 hover:text-indigo-600"
          >
            + Add driver
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-6">
          {vehicles.map((vehicle, i) => (
            <div key={i} className="rounded-lg border border-zinc-200 p-4 space-y-4">
              <h3 className="font-medium text-zinc-900">Vehicle {i + 1}</h3>
              <div>
                <label className={labelClass} htmlFor={`vehicle-${i}-vin`}>VIN</label>
                <input
                  id={`vehicle-${i}-vin`}
                  className={inputClass}
                  required
                  maxLength={17}
                  value={vehicle.vin}
                  onChange={(e) => handleVinChange(i, e.target.value)}
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Year, make, and model will fill in automatically once you enter the VIN.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className={labelClass} htmlFor={`vehicle-${i}-year`}>Year</label>
                  <input
                    id={`vehicle-${i}-year`}
                    className={inputClass}
                    value={vehicle.year}
                    onChange={(e) => updateVehicle(i, { year: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`vehicle-${i}-make`}>Make</label>
                  <input
                    id={`vehicle-${i}-make`}
                    className={inputClass}
                    value={vehicle.make}
                    onChange={(e) => updateVehicle(i, { make: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`vehicle-${i}-model`}>Model</label>
                  <input
                    id={`vehicle-${i}-model`}
                    className={inputClass}
                    value={vehicle.model}
                    onChange={(e) => updateVehicle(i, { model: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor={`vehicle-${i}-coverage`}>Coverage</label>
                <select
                  id={`vehicle-${i}-coverage`}
                  className={inputClass}
                  required
                  value={vehicle.coverage}
                  onChange={(e) =>
                    updateVehicle(i, { coverage: e.target.value as Vehicle["coverage"] })
                  }
                >
                  <option value="" disabled>
                    Select
                  </option>
                  {COVERAGE_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setVehicles((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-sm text-red-600"
                >
                  Remove vehicle
                </button>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => setVehicles((prev) => [...prev, { ...EMPTY_VEHICLE }])}
            className="w-full rounded-md border border-dashed border-zinc-300 py-2 text-sm text-zinc-600 hover:border-indigo-400 hover:text-indigo-600"
          >
            + Add vehicle
          </button>
        </div>
      )}

      {showValidation && (
        <p className="mt-4 text-sm text-red-600">
          Please fill in the highlighted fields.
        </p>
      )}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-8 flex justify-between">
        <button
          type="button"
          onClick={() => {
            setShowValidation(false);
            setStep((s) => s - 1);
          }}
          disabled={step === 1}
          className="rounded-md px-4 py-2 text-sm font-medium text-zinc-600 disabled:opacity-0"
        >
          Back
        </button>

        {step < 3 ? (
          <button
            type="submit"
            className="rounded-md bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Next
          </button>
        ) : (
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit"}
          </button>
        )}
      </div>
    </form>
  );
}
