import { z } from "zod/v4";

/**
 * Base schema for the professional profile.
 *
 * Represents the structured information extracted from JSON-LD.
 */
export const ProfileSchema = z.object({
  "@type": z.string(),
  name: z.string(),
  jobTitle: z.string(),
  description: z.string(),
  url: z.string().url(),
  sameAs: z.array(z.string().url()),
  knowsAbout: z.array(z.string()),
  hasOccupation: z.array(
    z.object({
      roleName: z.string(),
      startDate: z.string(),
      endDate: z.string().optional(),
      description: z.string(),
    }),
  ),
  alumniOf: z.array(
    z.object({
      "@type": z.string(),
      name: z.string(),
      sameAs: z.string().url().optional(),
    }),
  ),
});

/**
 * Extended profile schema combining structured data with
 * detailed professional documentation from llms-full.txt.
 */
export const ProfileDetailSchema = ProfileSchema.extend({
  documentation: z.string().min(1),
});

export type Profile = z.infer<typeof ProfileSchema>;

export type ProfileDetail = z.infer<typeof ProfileDetailSchema>;
