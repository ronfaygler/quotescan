import { z } from "zod";
import {
  isValidVehicleYear,
  isValidVin,
  LICENSE_NUMBER_PATTERN,
  INTERNATIONAL_LICENSE_PATTERN,
  PERSON_NAME_PATTERN,
  VEHICLE_TEXT_PATTERN,
} from "./form-validation";
import { RELATIONSHIP_OPTIONS, YEARS_LICENSED_OPTIONS, COVERAGE_OPTIONS } from "./survey-types";
import { LICENSE_STATE_OPTIONS, INTERNATIONAL } from "./us-states";

const PHONE_PATTERN = "\\(\\d{3}\\) \\d{3}-\\d{4}";

function anchored(pattern: string): RegExp {
  return new RegExp(`^(?:${pattern})$`, "u");
}

const nameSchema = z.string().max(100).regex(anchored(PERSON_NAME_PATTERN));
const vehicleTextSchema = z.string().max(100).regex(anchored(VEHICLE_TEXT_PATTERN));
const phoneSchema = z.string().regex(anchored(PHONE_PATTERN));
const emailSchema = z.string().max(254).email();

const MAX_PEOPLE = 20;
const MAX_VEHICLES = 20;

const driverSchema = z
  .object({
    fullName: z.string().max(100),
    relationship: z.enum([...RELATIONSHIP_OPTIONS, ""]),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    licenseState: z
      .string()
      .refine((state) => state === "" || LICENSE_STATE_OPTIONS.includes(state)),
    licenseNumber: z.string().max(20),
    yearsLicensed: z.enum([...YEARS_LICENSED_OPTIONS, ""]),
  })
  .refine(
    (driver) => {
      if (driver.licenseNumber === "") return true;
      const pattern =
        driver.licenseState === INTERNATIONAL
          ? INTERNATIONAL_LICENSE_PATTERN
          : LICENSE_NUMBER_PATTERN;
      return anchored(pattern).test(driver.licenseNumber);
    },
    { message: "Invalid license number", path: ["licenseNumber"] }
  );

const vehicleSchema = z
  .object({
    vin: z.string().refine((vin) => vin === "" || isValidVin(vin), {
      message: "Invalid VIN",
    }),
    year: z.string().refine((year) => isValidVehicleYear(year), {
      message: "Invalid vehicle year",
    }),
    make: vehicleTextSchema,
    model: vehicleTextSchema,
    coverage: z.enum([...COVERAGE_OPTIONS, ""]),
  });

export const surveySchema = z.object({
  businessId: z.string().min(1).max(100),
  primaryDriver: z.object({
    firstName: nameSchema,
    lastName: nameSchema,
    address: z.string().min(1).max(200),
    email: emailSchema,
    phone: phoneSchema,
  }),
  acceptedTerms: z.boolean(),
  termsVersion: z.string().min(1).max(50),
  drivers: z.array(driverSchema).max(MAX_PEOPLE),
  vehicles: z.array(vehicleSchema).max(MAX_VEHICLES),
  referralFriendName: z.string().max(100),
});
