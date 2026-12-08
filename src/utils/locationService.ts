import { supabase } from '../Context/supabaseClient';
import {
  DEFAULT_SUB_AREAS,
  DEFAULT_AREAS,
  DEFAULT_SUBAREA_AREAS_MAP,
} from '../components/SubAreaAreaInput';

export interface LocationsPayload {
  cities: string[];
  areasMap: Record<string, string[]>;
  fromDb: boolean;
}

function buildDefaults(): LocationsPayload {
  return {
    cities: [...DEFAULT_SUB_AREAS].sort(),
    areasMap: { ...DEFAULT_SUBAREA_AREAS_MAP },
    fromDb: false,
  };
}

async function seedDefaultLocations(): Promise<boolean> {
  try {
    const rows: Array<{ city: string; area: string | null }> = [];
    DEFAULT_SUB_AREAS.forEach((city) => {
      rows.push({ city: city.trim(), area: null });
      const mapped = DEFAULT_SUBAREA_AREAS_MAP[city];
      if (Array.isArray(mapped)) {
        mapped.forEach((area) => {
          if (area && area.trim()) {
            rows.push({ city: city.trim(), area: area.trim() });
          }
        });
      }
    });
    const { error } = await supabase.from('app_locations').insert(rows);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchLocationsFromDb(): Promise<LocationsPayload> {
  try {
    const { data, error } = await supabase
      .from('app_locations')
      .select('id, city, area')
      .order('city', { ascending: true });

    if (error) {
      // Table might not exist yet in Supabase; return defaults gracefully
      console.warn('app_locations fetch fallback:', error.message);
      return buildDefaults();
    }

    if (!data || data.length === 0) {
      const seeded = await seedDefaultLocations();
      if (seeded) {
        return fetchLocationsFromDb();
      }
      return buildDefaults();
    }

    const citySet = new Set<string>();
    const areasMap: Record<string, Set<string>> = {};

    data.forEach((row: any) => {
      const c = String(row.city || '').trim();
      const a = row.area ? String(row.area).trim() : '';
      if (!c) return;
      citySet.add(c);
      if (a) {
        if (!areasMap[c]) areasMap[c] = new Set<string>();
        areasMap[c].add(a);
      }
    });

    const finalAreasMap: Record<string, string[]> = {};
    Object.keys(areasMap).forEach((c) => {
      finalAreasMap[c] = Array.from(areasMap[c]).sort();
    });

    return {
      cities: Array.from(citySet).sort(),
      areasMap: finalAreasMap,
      fromDb: true,
    };
  } catch (err) {
    console.warn('fetchLocationsFromDb error:', err);
    return buildDefaults();
  }
}

export async function addCityInDb(city: string): Promise<{ ok: boolean; error?: string }> {
  const clean = city.trim();
  if (!clean) return { ok: false, error: 'City is empty' };
  const { error } = await supabase.from('app_locations').insert([{ city: clean, area: null }]);
  if (error && !String(error.message || '').toLowerCase().includes('duplicate')) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function renameCityInDb(oldCity: string, newCity: string): Promise<{ ok: boolean; error?: string }> {
  const cleanOld = oldCity.trim();
  const cleanNew = newCity.trim();
  if (!cleanOld || !cleanNew || cleanOld === cleanNew) return { ok: true };

  const { error: locErr } = await supabase
    .from('app_locations')
    .update({ city: cleanNew })
    .eq('city', cleanOld);

  if (locErr) return { ok: false, error: locErr.message };

  // Also sync existing customer & vendor records in DB
  await Promise.all([
    supabase.from('customers').update({ city: cleanNew }).eq('city', cleanOld),
    supabase.from('customers').update({ sub_area: cleanNew }).eq('sub_area', cleanOld),
    supabase.from('vendors').update({ city: cleanNew }).eq('city', cleanOld),
  ]);

  return { ok: true };
}

export async function deleteCityInDb(city: string): Promise<{ ok: boolean; error?: string }> {
  const clean = city.trim();
  if (!clean) return { ok: false, error: 'City is empty' };

  const { error } = await supabase.from('app_locations').delete().eq('city', clean);
  if (error) return { ok: false, error: error.message };

  // Clear from existing customer & vendor records so it doesn't stay orphaned
  await Promise.all([
    supabase.from('customers').update({ city: '' }).eq('city', clean),
    supabase.from('customers').update({ sub_area: '' }).eq('sub_area', clean),
    supabase.from('vendors').update({ city: '' }).eq('city', clean),
  ]);

  return { ok: true };
}

export async function addAreaInDb(city: string, area: string): Promise<{ ok: boolean; error?: string }> {
  const cleanCity = city.trim();
  const cleanArea = area.trim();
  if (!cleanCity || !cleanArea) return { ok: false, error: 'City and Area are required' };

  // Ensure parent city row exists too
  await addCityInDb(cleanCity);

  const { error } = await supabase
    .from('app_locations')
    .insert([{ city: cleanCity, area: cleanArea }]);

  if (error && !String(error.message || '').toLowerCase().includes('duplicate')) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function renameAreaInDb(
  city: string,
  oldArea: string,
  newArea: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanCity = city.trim();
  const cleanOld = oldArea.trim();
  const cleanNew = newArea.trim();
  if (!cleanCity || !cleanOld || !cleanNew || cleanOld === cleanNew) return { ok: true };

  // If the area existed only in DEFAULT_AREAS fallback, insert if not present
  const { data: existing } = await supabase
    .from('app_locations')
    .select('id')
    .eq('city', cleanCity)
    .eq('area', cleanOld)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from('app_locations')
      .update({ area: cleanNew })
      .eq('id', existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    await addAreaInDb(cleanCity, cleanNew);
  }

  await Promise.all([
    supabase.from('customers').update({ area: cleanNew }).eq('city', cleanCity).eq('area', cleanOld),
    supabase.from('customers').update({ area: cleanNew }).eq('sub_area', cleanCity).eq('area', cleanOld),
    supabase.from('vendors').update({ area: cleanNew }).eq('city', cleanCity).eq('area', cleanOld),
  ]);

  return { ok: true };
}

export async function deleteAreaInDb(city: string, area: string): Promise<{ ok: boolean; error?: string }> {
  const cleanCity = city.trim();
  const cleanArea = area.trim();
  if (!cleanCity || !cleanArea) return { ok: false, error: 'City and Area are required' };

  const { error } = await supabase
    .from('app_locations')
    .delete()
    .eq('city', cleanCity)
    .eq('area', cleanArea);

  if (error) return { ok: false, error: error.message };

  await Promise.all([
    supabase.from('customers').update({ area: '' }).eq('city', cleanCity).eq('area', cleanArea),
    supabase.from('customers').update({ area: '' }).eq('sub_area', cleanCity).eq('area', cleanArea),
    supabase.from('vendors').update({ area: '' }).eq('city', cleanCity).eq('area', cleanArea),
  ]);

  return { ok: true };
}

export function getAreaOptionsForCity(
  city: string,
  areasMap: Record<string, string[]>
): string[] {
  const clean = city.trim();
  if (clean && areasMap[clean] && areasMap[clean].length > 0) {
    return areasMap[clean];
  }
  return DEFAULT_AREAS;
}
