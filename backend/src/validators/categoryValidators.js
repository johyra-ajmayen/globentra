import { z } from "zod";
import { CATEGORY_KINDS } from "../models/category.js";

// Every field, written once. No ".default()" here: the model fills in defaults on create,
// and a partial update must never overwrite saved values with defaults.
const shape = {
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name is too long")
    .refine((v) => /[a-z0-9]/i.test(v), "Name must contain letters or numbers"),
  kind: z.enum(CATEGORY_KINDS, { error: `Invalid category kind. Choose one of: ${CATEGORY_KINDS.join(", ")}` }),
  description: z.string().trim().max(300, "Description is too long"),
  // A lucide icon name such as "graduation-cap" (the frontend falls back to a globe if unknown).
  // Empty means "keep the current icon" (the model default is used on create).
  icon: z.string().trim().toLowerCase().max(40, "Icon name is too long").regex(/^[a-z0-9-]*$/, "Icon must be a name like graduation-cap"),
  order: z.coerce.number().int("Order must be a whole number").min(0, "Order cannot be negative").max(999, "Order is too large"),
  filterValue: z.string().trim().max(60, "Filter value is too long"),
  isActive: z.boolean(),
};

// CREATE: only the name is required.
export const categoryCreateSchema = z.object(shape).partial().extend({ name: shape.name });

// UPDATE: send only what changed.
export const categoryUpdateSchema = z.object(shape).partial();
