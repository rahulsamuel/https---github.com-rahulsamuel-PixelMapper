'use server';

import { updateLedProduct } from '@/services/supabase';
import { getSessionUser } from '@/lib/supabase/session-user';
import { z } from 'zod';

const formSchema = z.object({
  manufacturer: z.string().min(2, { message: "Manufacturer name must be at least 2 characters." }).transform(val => val.toUpperCase()),
  productName: z.string().min(2, { message: "Product name must be at least 2 characters." }).transform(val => val.toUpperCase()),

  tileWidthPx: z.coerce.number().min(1, { message: "Must be at least 1." }),
  tileHeightPx: z.coerce.number().min(1, { message: "Must be at least 1." }),
  tileWidthMm: z.coerce.number().min(1, { message: "Must be at least 1." }),
  tileHeightMm: z.coerce.number().min(1, { message: "Must be at least 1." }),

  tileWeightKg: z.coerce.number().min(0.1, { message: "Must be positive." }),

  maxPowerConsumption: z.coerce.number().min(1, { message: "Must be positive." }),
  avgPowerConsumption: z.union([z.literal(''), z.coerce.number().min(0, { message: "Must be non-negative." })]).optional(),

  maxBrightness: z.coerce.number().min(1, { message: "Must be positive." }),
  refreshRate: z.coerce.number().min(1, { message: "Must be positive." }),

  applicationIndoor: z.boolean().default(false),
  applicationOutdoor: z.boolean().default(false),
  applicationFloor: z.boolean().default(false),

  halfTileProductId: z.union([z.literal(''), z.string().uuid()]).optional(),
});

export type FormState = {
  message: string;
  errors?: z.ZodIssue[];
  success: boolean;
};

export async function updateProductAction(productId: string, prevState: FormState, formData: FormData): Promise<FormState> {
  const accessToken = (formData.get('accessToken') as string) || null;
  const sessionUser = await getSessionUser(accessToken);
  if (!sessionUser || !accessToken) {
    return { success: false, message: 'Please sign in to update products.' };
  }

  const validatedFields = formSchema.safeParse({
    ...Object.fromEntries(formData.entries()),
    applicationIndoor: formData.get('applicationIndoor') === 'true',
    applicationOutdoor: formData.get('applicationOutdoor') === 'true',
    applicationFloor: formData.get('applicationFloor') === 'true',
  });

  if (!validatedFields.success) {
    return {
      success: false,
      errors: validatedFields.error.issues,
      message: 'Please correct the errors in the form.',
    };
  }

  try {
    const { success, error } = await updateLedProduct(productId, {
      manufacturer: validatedFields.data.manufacturer,
      productName: validatedFields.data.productName,
      tileWidthPx: validatedFields.data.tileWidthPx,
      tileHeightPx: validatedFields.data.tileHeightPx,
      wattsPerTile: validatedFields.data.maxPowerConsumption,
      avgWattsPerTile: typeof validatedFields.data.avgPowerConsumption === 'number' ? validatedFields.data.avgPowerConsumption : null,
      halfTileProductId: validatedFields.data.halfTileProductId ? validatedFields.data.halfTileProductId : null,
    }, accessToken as string);

    if (!success) {
      throw new Error(error || 'Failed to update product');
    }

    return {
      success: true,
      message: 'Product has been updated successfully!',
    };
  } catch (error) {
    console.error('Update product error:', error);
    return {
      success: false,
      message: 'Could not update the product. Please try again.',
    };
  }
}
