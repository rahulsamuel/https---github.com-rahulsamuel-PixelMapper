import { getRackEquipmentCategories, getRackEquipmentLibrary } from '@/services/supabase';
import { RackEquipmentAdmin } from '@/components/admin/rack-equipment-admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function RackEquipmentPage() {
  const [{ data: equipment, error }, { data: categories, error: categoryError }] = await Promise.all([
    getRackEquipmentLibrary(true),
    getRackEquipmentCategories(true),
  ]);

  if (error || categoryError) {
    return (
      <div className="container mx-auto p-8">
        <p className="text-destructive">Error loading equipment: {error}</p>
      </div>
    );
  }

  return <RackEquipmentAdmin equipment={equipment} categories={categories} />;
}
