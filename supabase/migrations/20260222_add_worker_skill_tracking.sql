-- Add worker_id to workers table if not exists
ALTER TABLE public.workers
ADD COLUMN IF NOT EXISTS base_salary NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Create worker_skills table (One worker can have multiple skills)
CREATE TABLE IF NOT EXISTS public.worker_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  worker_id UUID REFERENCES public.workers(id) ON DELETE CASCADE NOT NULL,
  skill_type TEXT NOT NULL, -- "Embroidery", "Tailor", "Applique", "Handwork", "Scalf", "Hanging", etc.
  unit_type TEXT NOT NULL, -- "pieces" OR "hours" OR "fixed"
  rate NUMERIC NOT NULL DEFAULT 0, -- Amount per piece/hour OR fixed amount
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add worker_id and quantity to services table
ALTER TABLE public.services
ADD COLUMN IF NOT EXISTS worker_id UUID REFERENCES public.workers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS quantity NUMERIC DEFAULT 1,
ADD COLUMN IF NOT EXISTS unit_type TEXT DEFAULT 'pieces'; -- "pieces", "hours", or "fixed"

-- Update salaries table to link to worker_id instead of just worker_name
ALTER TABLE public.salaries
ADD COLUMN IF NOT EXISTS worker_id UUID REFERENCES public.workers(id) ON DELETE CASCADE;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_worker_skills_worker_id ON public.worker_skills(worker_id);
CREATE INDEX IF NOT EXISTS idx_worker_skills_user_id ON public.worker_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_services_worker_id ON public.services(worker_id);
CREATE INDEX IF NOT EXISTS idx_salaries_worker_id ON public.salaries(worker_id);

-- Enable RLS on worker_skills
ALTER TABLE public.worker_skills ENABLE ROW LEVEL SECURITY;

-- RLS Policies for worker_skills
DROP POLICY IF EXISTS "Users can view their own worker skills" ON public.worker_skills;
CREATE POLICY "Users can view their own worker skills" ON public.worker_skills FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own worker skills" ON public.worker_skills;
CREATE POLICY "Users can create their own worker skills" ON public.worker_skills FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own worker skills" ON public.worker_skills;
CREATE POLICY "Users can update their own worker skills" ON public.worker_skills FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own worker skills" ON public.worker_skills;
CREATE POLICY "Users can delete their own worker skills" ON public.worker_skills FOR DELETE USING (auth.uid() = user_id);

-- Create trigger for worker_skills updated_at
DROP TRIGGER IF EXISTS update_worker_skills_updated_at ON public.worker_skills;
CREATE TRIGGER update_worker_skills_updated_at BEFORE UPDATE ON public.worker_skills FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
