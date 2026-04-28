CREATE TABLE public.attendance (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL,
  student_id UUID NOT NULL,
  date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'present',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, date)
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Attendance select own" ON public.attendance FOR SELECT USING (auth.uid() = teacher_id);
CREATE POLICY "Attendance insert own" ON public.attendance FOR INSERT WITH CHECK (auth.uid() = teacher_id);
CREATE POLICY "Attendance update own" ON public.attendance FOR UPDATE USING (auth.uid() = teacher_id);
CREATE POLICY "Attendance delete own" ON public.attendance FOR DELETE USING (auth.uid() = teacher_id);

CREATE INDEX idx_attendance_teacher_date ON public.attendance(teacher_id, date);