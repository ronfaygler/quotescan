"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import AddressField, { preloadGooglePlacesLibrary } from "./AddressField";
import DateOfBirthSelect from "./DateOfBirthSelect";
import InfoModal, { type InfoModalHandle } from "./InfoModal";
import LeaveFormDialog from "./LeaveFormDialog";
import MakeCombobox from "./MakeCombobox";
import SurveyDraftDialog from "./SurveyDraftDialog";
import TurnstileWidget from "./TurnstileWidget";
import { decodeVin } from "@/lib/decode-vin";
import { clearDraft, loadDraft, saveDraft } from "@/lib/survey-draft";
import {
  INTERNATIONAL_LICENSE_PATTERN,
  LICENSE_NUMBER_PATTERN,
  PERSON_NAME_PATTERN,
  VEHICLE_TEXT_PATTERN,
  isValidVehicleYear,
  isValidVin,
  normalizeLicenseNumber,
} from "@/lib/form-validation";
import { INTERNATIONAL, LICENSE_STATE_OPTIONS } from "@/lib/us-states";
import { TERMS_SECTIONS, TERMS_VERSION } from "@/lib/terms-of-service";
import { findMake } from "@/lib/vehicle-makes";
import {
  COVERAGE_DESCRIPTIONS,
  COVERAGE_LABELS,
  COVERAGE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  YEARS_LICENSED_LABELS,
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
  licenseState: "California",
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

const PHONE_PATTERN = "\\(\\d{3}\\) \\d{3}-\\d{4}";

const baseInputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100";
const labelClass = "block text-sm font-medium text-zinc-700 mb-1";
const removeButtonClass =
  "rounded-md border border-red-200 px-3 py-1 text-sm text-red-600 hover:bg-red-50";

function fieldLabel(target: HTMLElement): string {
  const label = document.querySelector(`label[for="${target.id}"]`);
  return label?.textContent?.trim() || "This field";
}

function friendlyMessage(target: HTMLInputElement | HTMLSelectElement): string {
  const label = fieldLabel(target).replace(/\s*\(optional\)$/i, "");
  if (target.validity.valueMissing) return `${label} is required.`;
  // Lowercase for mid-sentence use, but keep acronyms like "VIN" as-is.
  const inSentence = label
    .split(" ")
    .map((w) => (w === w.toUpperCase() ? w : w.toLowerCase()))
    .join(" ");
  if (/^vehicle-\d+-year$/.test(target.id)) {
    const maxYear = new Date().getFullYear() + 1;
    return `Enter a valid ${inSentence} (1900–${maxYear}).`;
  }
  return `Enter a valid ${inSentence}.`;
}

class SubmitError extends Error {}

function subscribeNever() {
  return () => {};
}
function getHasHydratedSnapshot() {
  return true;
}
function getServerHasHydratedSnapshot() {
  return false;
}

export default function SurveyForm({ businessId }: { businessId: string }) {
  // localStorage doesn't exist during SSR, so the draft can only be checked
  // client-side. useSyncExternalStore (with a server snapshot of `false`) is
  // the mechanism React provides for exactly this "value differs between
  // server and client" case: the server and the client's pre-hydration
  // render both see hasHydrated=false (nothing to flash), and immediately
  // after hydration completes, React switches to the real client value on
  // its own — no manual setState-in-an-effect required.
  const hasHydrated = useSyncExternalStore(
    subscribeNever,
    getHasHydratedSnapshot,
    getServerHasHydratedSnapshot
  );
  const pendingDraft = useMemo(
    () => (hasHydrated ? loadDraft(businessId) : null),
    [hasHydrated, businessId]
  );
  const [draftDecided, setDraftDecided] = useState(false);
  // No draft to decide on means there's nothing to block the form with.
  const draftResolved = pendingDraft === null || draftDecided;

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showValidation, setShowValidation] = useState(false);
  const [addressMissing, setAddressMissing] = useState(false);
  const [friendNameMissing, setFriendNameMissing] = useState(false);
  const [invalidMessage, setInvalidMessage] = useState<string | null>(null);
  const firstInvalidCapturedRef = useRef(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const allowNavigationRef = useRef(false);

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
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [turnstileToken, setTurnstileToken] = useState("");
  const [referredByFriend, setReferredByFriend] = useState(false);
  const [friendFullName, setFriendFullName] = useState("");
  const termsModalRef = useRef<InfoModalHandle>(null);
  const [drivers, setDrivers] = useState<Driver[]>([{ ...EMPTY_DRIVER }]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([{ ...EMPTY_VEHICLE }]);

  // Skips the one autosave that would otherwise fire the instant the resume
  // dialog is dismissed (Resume: redundant with the draft already on disk;
  // Start Over: would immediately re-persist the blank state we just cleared).
  const skipNextAutosaveRef = useRef(false);

  function handleResumeDraft() {
    if (!pendingDraft) return;
    setStep(pendingDraft.step);
    setPrimaryDriver(pendingDraft.primaryDriver);
    setAcceptedTerms(pendingDraft.acceptedTerms);
    setDrivers(pendingDraft.drivers);
    setVehicles(pendingDraft.vehicles);
    skipNextAutosaveRef.current = true;
    setDraftDecided(true);
  }

  function handleStartOverDraft() {
    clearDraft(businessId);
    skipNextAutosaveRef.current = true;
    setDraftDecided(true);
  }

  // The address field (step 2) only mounts, and so only starts loading the
  // Google Places widget's script, once the user reaches it — which is also
  // the moment they're about to type into it. Warming it as soon as the form
  // mounts means it's ready by then instead of visibly loading in front of
  // the user.
  useEffect(() => {
    preloadGooglePlacesLibrary();
  }, []);

  // Guarded on draftResolved so we never overwrite the stored draft with the
  // form's blank initial state while the resume dialog is still pending.
  useEffect(() => {
    if (!draftResolved || submitted) return;
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    const timeoutId = setTimeout(() => {
      saveDraft(businessId, { step, primaryDriver, acceptedTerms, drivers, vehicles });
    }, 400);
    return () => clearTimeout(timeoutId);
  }, [draftResolved, submitted, step, primaryDriver, acceptedTerms, drivers, vehicles, businessId]);

  // Intercepts the browser/device back button (and swipe-back gesture) so
  // leaving mid-form needs confirmation. One history entry is pushed up
  // front; "back" then lands on the real entry just behind it, firing
  // popstate instead of actually navigating away. That's cancelled by
  // going forward again — re-entering the same still-there entry, rather
  // than pushing a new one each decline, which would make the stack (and
  // the number of steps needed to really leave) grow without bound. A ref
  // suppresses the nested popstate that going forward itself fires.
  // hasPushedGuardRef makes the initial push idempotent against React
  // Strict Mode's dev-only double-invoke of this effect, which would
  // otherwise push two entries instead of one on mount. With exactly one
  // extra entry maintained, Leave always needs exactly two steps back.
  const hasPushedGuardRef = useRef(false);
  useEffect(() => {
    if (submitted) return;
    if (!hasPushedGuardRef.current) {
      window.history.pushState(null, "", window.location.href);
      hasPushedGuardRef.current = true;
    }
    let correcting = false;
    function handlePopState() {
      if (correcting) {
        correcting = false;
        return;
      }
      if (allowNavigationRef.current) return;
      correcting = true;
      window.history.forward();
      setShowLeaveConfirm(true);
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [submitted]);

  function handleStayOnForm() {
    setShowLeaveConfirm(false);
  }

  function handleConfirmLeave() {
    allowNavigationRef.current = true;
    setShowLeaveConfirm(false);
    window.history.go(-2);
  }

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
          make: findMake(decoded.make) ?? decoded.make,
          model: decoded.model,
        });
      }
    }
  }

  // Resets which field is treated as "first invalid" right before the
  // browser runs its validation pass for this submit attempt.
  function resetInvalidTracking() {
    firstInvalidCapturedRef.current = false;
  }

  // The browser only fires "submit" on a valid form — an invalid submission
  // attempt fires non-bubbling "invalid" events on each bad field instead,
  // which is what actually drives the validation UI below. All of a single
  // pass's "invalid" events fire synchronously before this runs again, so
  // only the first one (in DOM order) ends up setting the message. This is
  // tracked with a boolean, not the field's id — an id can legitimately be
  // an empty string, which would be falsy and let a later field's message
  // overwrite the real first one.
  function handleInvalid(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setShowValidation(true);
    const target = e.target as HTMLInputElement | HTMLSelectElement;
    if (!firstInvalidCapturedRef.current) {
      firstInvalidCapturedRef.current = true;
      setInvalidMessage(friendlyMessage(target));
    }
  }

  function handleStepSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Step 2's form is rendered with noValidate so this runs before the
    // browser's native validation gets a chance to report a different
    // field first — address must always win when it's the one missing.
    if (step === 2) {
      // Checked ahead of the address, and flagged separately from
      // showValidation, so a blank friend's name is reported (and
      // highlighted) on its own instead of being masked by the address
      // check or blaming some other unrelated empty field further down.
      if (referredByFriend && !friendFullName.trim()) {
        setFriendNameMissing(true);
        setInvalidMessage("Friend's full name is required.");
        return;
      }
      setFriendNameMissing(false);
      if (!primaryDriver.address.trim()) {
        // Flagged separately from showValidation, which drives every other
        // field's native :invalid styling — otherwise every other empty
        // required field (e.g. the friend's name) would turn red too, even
        // though the only problem reported is the missing address.
        setAddressMissing(true);
        setInvalidMessage("Address is required.");
        return;
      }
      setAddressMissing(false);
      // Address is fine — now trigger native validation for the rest of
      // step 2's fields (it was skipped because of noValidate).
      if (!e.currentTarget.reportValidity()) return;
    }

    setShowValidation(false);
    setInvalidMessage(null);
    if (step < 3) {
      setStep((s) => s + 1);
    } else {
      handleSubmit();
    }
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    const payload: SurveyPayload & { turnstileToken: string } = {
      businessId,
      primaryDriver,
      acceptedTerms,
      termsVersion: TERMS_VERSION,
      drivers,
      vehicles,
      referralFriendName: referredByFriend ? friendFullName : "",
      turnstileToken,
    };
    try {
      const res = await fetch("/api/submit-survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new SubmitError(
          (data && typeof data.error === "string" && data.error) ||
            `Submission failed (${res.status}).`
        );
      }
      setSubmitted(true);
      clearDraft(businessId);
    } catch (err) {
      setError(
        err instanceof SubmitError
          ? err.message
          : "Network error. Please check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!hasHydrated) {
    return null;
  }

  if (!draftResolved) {
    return (
      <SurveyDraftDialog
        open
        onResume={handleResumeDraft}
        onStartOver={handleStartOverDraft}
      />
    );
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
    <>
      <LeaveFormDialog
        open={showLeaveConfirm}
        onStay={handleStayOnForm}
        onLeave={handleConfirmLeave}
      />
      <form
        onSubmit={handleStepSubmit}
        onInvalidCapture={handleInvalid}
        noValidate={step === 2}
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
              pattern={PERSON_NAME_PATTERN}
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
              pattern={PERSON_NAME_PATTERN}
              value={primaryDriver.lastName}
              onChange={(e) =>
                setPrimaryDriver((p) => ({ ...p, lastName: e.target.value }))
              }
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
              pattern={PHONE_PATTERN}
              placeholder="(555) 123-4567"
              value={primaryDriver.phone}
              onChange={(e) =>
                setPrimaryDriver((p) => ({ ...p, phone: formatPhone(e.target.value) }))
              }
            />
          </div>
          <div className="flex items-start gap-2">
            <input
              id="acceptTerms"
              type="checkbox"
              required
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="acceptTerms" className="text-sm text-zinc-700">
              I agree to the{" "}
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.preventDefault();
                  termsModalRef.current?.open();
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  termsModalRef.current?.open();
                }}
                className="cursor-pointer font-medium text-indigo-700 underline-offset-2 hover:underline"
              >
                Terms of Use
              </span>
            </label>
            <InfoModal
              ref={termsModalRef}
              label="View Terms of Use"
              title="Terms of Use"
              widthClassName="max-w-xl"
            >
              <div className="space-y-3">
                {TERMS_SECTIONS.map((section) => (
                  <div key={section.heading}>
                    <h3 className="font-semibold text-zinc-900">
                      {section.heading}
                    </h3>
                    <p>{section.body}</p>
                  </div>
                ))}
              </div>
            </InfoModal>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2">
              <input
                id="referredByFriend"
                type="checkbox"
                checked={referredByFriend}
                onChange={(e) => {
                  setReferredByFriend(e.target.checked);
                  if (!e.target.checked) setFriendNameMissing(false);
                }}
                className="h-5 w-5 shrink-0 rounded border-2 border-zinc-400 text-indigo-600 focus:ring-2 focus:ring-indigo-200"
              />
              <label htmlFor="referredByFriend" className="text-sm text-zinc-700">
                Did you hear about us from a friend?
              </label>
            </div>
            {referredByFriend && (
              <div className="mt-2">
                <label className="sr-only" htmlFor="friendFullName">
                  Friend&apos;s full name
                </label>
                <input
                  id="friendFullName"
                  className={
                    friendNameMissing
                      ? `${baseInputClass} border-red-400 ring-2 ring-red-100`
                      : inputClass
                  }
                  required
                  pattern={PERSON_NAME_PATTERN}
                  placeholder="Friend's Full Name"
                  value={friendFullName}
                  onChange={(e) => {
                    setFriendFullName(e.target.value);
                    if (e.target.value.trim()) setFriendNameMissing(false);
                  }}
                />
              </div>
            )}
          </div>
          <div>
            <label className={labelClass} htmlFor="address">Address</label>
            <AddressField
              id="address"
              value={primaryDriver.address}
              onChange={(address) => {
                setPrimaryDriver((p) => ({ ...p, address }));
                if (address.trim()) setAddressMissing(false);
              }}
              required
              invalid={addressMissing}
            />
            <p className="mt-1 text-xs text-zinc-500">
              Addresses in the USA only.
            </p>
          </div>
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
                      pattern={PERSON_NAME_PATTERN}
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
                            <>
                              <label
                                className="sr-only"
                                htmlFor={`driver-${i}-relationshipOther`}
                              >
                                Other Relationship
                              </label>
                              <input
                                id={`driver-${i}-relationshipOther`}
                                className={`${inputClass} mt-2`}
                                required
                                placeholder="Please specify"
                                value={driver.relationship === "Other" ? "" : driver.relationship}
                                onChange={(e) => updateDriver(i, { relationship: e.target.value })}
                              />
                            </>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}

              <div>
                <label className={labelClass} htmlFor={`driver-${i}-dateOfBirth-month`}>
                  Date of birth
                </label>
                <DateOfBirthSelect
                  id={`driver-${i}-dateOfBirth`}
                  className={inputClass}
                  value={driver.dateOfBirth}
                  onChange={(dateOfBirth) => updateDriver(i, { dateOfBirth })}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor={`driver-${i}-licenseState`}>License state</label>
                <select
                  id={`driver-${i}-licenseState`}
                  className={inputClass}
                  required
                  value={driver.licenseState}
                  onChange={(e) => updateDriver(i, { licenseState: e.target.value })}
                >
                  {LICENSE_STATE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor={`driver-${i}-licenseNumber`}>Driver license number</label>
                <input
                  id={`driver-${i}-licenseNumber`}
                  className={inputClass}
                  pattern={
                    driver.licenseState === INTERNATIONAL
                      ? INTERNATIONAL_LICENSE_PATTERN
                      : LICENSE_NUMBER_PATTERN
                  }
                  maxLength={driver.licenseState === INTERNATIONAL ? 20 : 13}
                  autoCapitalize="characters"
                  value={driver.licenseNumber}
                  onChange={(e) =>
                    updateDriver(i, { licenseNumber: normalizeLicenseNumber(e.target.value) })
                  }
                />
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
                      {YEARS_LICENSED_LABELS[y]}
                    </option>
                  ))}
                </select>
              </div>

              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setDrivers((prev) => prev.filter((_, idx) => idx !== i))}
                  className={removeButtonClass}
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
                <label className={labelClass} htmlFor={`vehicle-${i}-vin`}>
                  VIN <span className="font-normal text-zinc-400">(optional)</span>
                </label>
                <input
                  id={`vehicle-${i}-vin`}
                  className={inputClass}
                  maxLength={17}
                  autoCapitalize="characters"
                  ref={(el) => {
                    el?.setCustomValidity(
                      vehicle.vin === "" || isValidVin(vehicle.vin) ? "" : "Invalid VIN"
                    );
                  }}
                  value={vehicle.vin}
                  onChange={(e) => handleVinChange(i, e.target.value)}
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Year, make, and model will fill in automatically once you enter the VIN.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className={labelClass} htmlFor={`vehicle-${i}-year`}>Year</label>
                  <input
                    id={`vehicle-${i}-year`}
                    className={inputClass}
                    required
                    inputMode="numeric"
                    maxLength={4}
                    ref={(el) => {
                      el?.setCustomValidity(
                        vehicle.year === "" || isValidVehicleYear(vehicle.year)
                          ? ""
                          : "Invalid year"
                      );
                    }}
                    value={vehicle.year}
                    onChange={(e) => updateVehicle(i, { year: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`vehicle-${i}-make`}>Make</label>
                  <MakeCombobox
                    id={`vehicle-${i}-make`}
                    inputClassName={inputClass}
                    value={vehicle.make}
                    onChange={(make) => updateVehicle(i, { make })}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor={`vehicle-${i}-model`}>Model</label>
                  <input
                    id={`vehicle-${i}-model`}
                    className={inputClass}
                    required
                    pattern={VEHICLE_TEXT_PATTERN}
                    value={vehicle.model}
                    onChange={(e) => updateVehicle(i, { model: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <label
                    className="text-sm font-medium text-zinc-700"
                    htmlFor={`vehicle-${i}-coverage`}
                  >
                    Coverage
                  </label>
                  <InfoModal
                    label="What do the coverage options mean?"
                    title="Coverage options"
                  >
                    <dl className="space-y-3">
                      {COVERAGE_OPTIONS.map((c) => (
                        <div key={c}>
                          <dt className="font-semibold text-zinc-900">{COVERAGE_LABELS[c]}</dt>
                          <dd>{COVERAGE_DESCRIPTIONS[c]}</dd>
                        </div>
                      ))}
                    </dl>
                  </InfoModal>
                </div>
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
                      {COVERAGE_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>

              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setVehicles((prev) => prev.filter((_, idx) => idx !== i))}
                  className={removeButtonClass}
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

      {step === 3 && turnstileSiteKey && (
        <TurnstileWidget onVerify={setTurnstileToken} />
      )}

      {invalidMessage && (
        <p className="mt-4 text-sm text-red-600">{invalidMessage}</p>
      )}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-8 flex justify-between">
        <button
          type="button"
          onClick={() => {
            setShowValidation(false);
            setInvalidMessage(null);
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
            onClick={resetInvalidTracking}
            className="rounded-md bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Next
          </button>
        ) : (
          <button
            type="submit"
            onClick={resetInvalidTracking}
            disabled={submitting || (!!turnstileSiteKey && !turnstileToken)}
            className="rounded-md bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit"}
          </button>
        )}
      </div>
      </form>
    </>
  );
}
