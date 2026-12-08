-- Database table for Cities & Areas (completely DB-backed)
CREATE TABLE IF NOT EXISTS public.app_locations (
  id BIGSERIAL PRIMARY KEY,
  city TEXT NOT NULL,
  area TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS app_locations_city_area_unique
  ON public.app_locations (LOWER(TRIM(city)), COALESCE(LOWER(TRIM(area)), ''));

ALTER TABLE public.app_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all access to app_locations" ON public.app_locations;
CREATE POLICY "Allow all access to app_locations"
  ON public.app_locations
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Seed distinct existing cities from customers & vendors
INSERT INTO public.app_locations (city, area)
SELECT DISTINCT TRIM(city), NULL::TEXT
FROM (
  SELECT city FROM public.customers WHERE city IS NOT NULL AND TRIM(city) <> ''
  UNION
  SELECT sub_area AS city FROM public.customers WHERE sub_area IS NOT NULL AND TRIM(sub_area) <> ''
  UNION
  SELECT city FROM public.vendors WHERE city IS NOT NULL AND TRIM(city) <> ''
) c
ON CONFLICT DO NOTHING;

-- Seed distinct existing city + area pairs from customers & vendors
INSERT INTO public.app_locations (city, area)
SELECT DISTINCT TRIM(city), TRIM(area)
FROM (
  SELECT COALESCE(NULLIF(TRIM(city), ''), TRIM(sub_area)) AS city, area
  FROM public.customers
  WHERE area IS NOT NULL AND TRIM(area) <> ''
  UNION
  SELECT city, area
  FROM public.vendors
  WHERE city IS NOT NULL AND TRIM(city) <> '' AND area IS NOT NULL AND TRIM(area) <> ''
) a
WHERE city IS NOT NULL AND TRIM(city) <> ''
ON CONFLICT DO NOTHING;
