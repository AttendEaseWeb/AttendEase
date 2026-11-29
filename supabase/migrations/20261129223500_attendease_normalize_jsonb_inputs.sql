-- Accept JSON text as well as native JSONB values for backward compatibility.
-- The currently deployed app JSON.stringify()s these fields; the updated app
-- sends native JSONB arrays/objects. In both cases, store native JSONB.

CREATE OR REPLACE FUNCTION public.attendease_normalize_jsonb_input()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_TABLE_NAME = 'class_sections' THEN
        IF jsonb_typeof(NEW.subjects) = 'string' THEN
            NEW.subjects := (NEW.subjects #>> '{}')::jsonb;
        END IF;

        IF jsonb_typeof(NEW."enrolledStudentIds") = 'string' THEN
            NEW."enrolledStudentIds" := (NEW."enrolledStudentIds" #>> '{}')::jsonb;
        END IF;
    ELSIF TG_TABLE_NAME = 'attendance_records' THEN
        IF NEW."verifiedLocation" IS NOT NULL
            AND jsonb_typeof(NEW."verifiedLocation") = 'string'
        THEN
            NEW."verifiedLocation" := (NEW."verifiedLocation" #>> '{}')::jsonb;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS class_sections_normalize_jsonb
    ON public.class_sections;
CREATE TRIGGER class_sections_normalize_jsonb
BEFORE INSERT OR UPDATE
ON public.class_sections
FOR EACH ROW
EXECUTE FUNCTION public.attendease_normalize_jsonb_input();

DROP TRIGGER IF EXISTS attendance_records_normalize_jsonb
    ON public.attendance_records;
CREATE TRIGGER attendance_records_normalize_jsonb
BEFORE INSERT OR UPDATE
ON public.attendance_records
FOR EACH ROW
EXECUTE FUNCTION public.attendease_normalize_jsonb_input();
