-- Add public_token column to bills and create RPC to fetch public bill by token

BEGIN;

ALTER TABLE IF EXISTS public.bills
    ADD COLUMN IF NOT EXISTS public_token text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bills_public_token ON public.bills (public_token);

-- Populate existing rows with a short token if missing
UPDATE public.bills
SET public_token = substring(md5(random()::text) from 1 for 12)
WHERE public_token IS NULL;

-- Function that returns bill + services + materials as JSON by token
CREATE OR REPLACE FUNCTION public.get_public_bill(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_bill RECORD;
  v_services jsonb;
  v_materials jsonb;
BEGIN
  SELECT * INTO v_bill FROM public.bills WHERE public_token = p_token LIMIT 1;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_agg(to_jsonb(s) - 'material_type' - 'material_name') INTO v_services
  FROM public.services s
  WHERE s.bill_id = v_bill.id AND (s.material_type IS NULL);

  SELECT jsonb_agg(to_jsonb(s)) INTO v_materials
  FROM public.services s
  WHERE s.bill_id = v_bill.id AND (s.material_type IS NOT NULL);

  RETURN jsonb_build_object('bill', to_jsonb(v_bill), 'services', COALESCE(v_services, '[]'::jsonb), 'materials', COALESCE(v_materials, '[]'::jsonb));
END;
$$;

-- Allow anon role to execute the RPC so public pages can call it
GRANT EXECUTE ON FUNCTION public.get_public_bill(text) TO anon;

COMMIT;
