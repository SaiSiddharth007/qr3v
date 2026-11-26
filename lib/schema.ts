import { z } from "zod";

const name = z.string().trim().min(2, "Please enter your full name").max(80, "Name is too long");
const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(120);
const message = z.string().trim().max(1000, "Keep it under 1000 characters").optional().default("");

export const waitlistSchema = z.object({
  type: z.literal("waitlist"),
  name,
  email,
  city: z.string().trim().min(2, "Which city should we deliver to?").max(60),
  message,
});

export const msmeSchema = z.object({
  type: z.literal("msme"),
  name,
  email,
  company: z.string().trim().min(2, "Enter your unit or company name").max(100),
  capacity: z.enum(["<500", "500-2000", "2000-10000", "10000+"], {
    message: "Select your monthly capacity",
  }),
  message,
});

export const investorSchema = z.object({
  type: z.literal("investor"),
  name,
  email,
  organization: z.string().trim().min(2, "Enter your fund, angel network or incubator").max(100),
  stage: z.enum(["angel", "pre-seed", "seed", "incubator", "grant"], { message: "Select a programme or stage" }),
  message,
});

export const inquirySchema = z.discriminatedUnion("type", [waitlistSchema, msmeSchema, investorSchema]);

export type InquiryInput = z.input<typeof inquirySchema>;
export type Inquiry = z.output<typeof inquirySchema>;
export type InquiryType = Inquiry["type"];

/** Flattens a ZodError into { fieldName: firstMessage }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
