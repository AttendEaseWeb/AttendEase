-- AttendEase schema for the current Express + @supabase/supabase-js data layer.
--
-- Column names intentionally match src/shared/types and src/server/db/store.ts.
-- IDs are text because the current API generates strings such as u-*, cls-*,
-- sess-*, att-*, and testing-only identifiers; it does not require UUID IDs.
--
-- NOTE: this migration creates a functional schema. It does not enable RLS or
-- grant client policies because the current app has no real per-user auth model
-- and uses a public/publishable key. Do not expose this database in production
-- until real server-side auth and a service-role-only data layer are added.

CREATE TABLE IF NOT EXISTS public.users (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL,
    "parentEmail" text,
    "parentPhone" text,
    role text NOT NULL,
    gender text,
    "avatarUrl" text,
    "studentId" text,
    "createdAt" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_role_check
        CHECK (role IN ('ADMIN', 'INSTRUCTOR', 'STUDENT')),
    CONSTRAINT users_gender_check
        CHECK (gender IS NULL OR gender IN ('MALE', 'FEMALE')),
    CONSTRAINT users_email_nonempty_check
        CHECK (length(trim(email)) > 0),
    CONSTRAINT users_name_nonempty_check
        CHECK (length(trim(name)) > 0)
);

-- Match AuthService.getUserByEmail(), which uses a case-insensitive email match.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key
    ON public.users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_student_id_key
    ON public.users ("studentId")
    WHERE "studentId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS users_role_idx
    ON public.users (role);
CREATE INDEX IF NOT EXISTS users_created_at_idx
    ON public.users ("createdAt" DESC);

CREATE TABLE IF NOT EXISTS public.class_sections (
    id text PRIMARY KEY,
    "sectionName" text NOT NULL,
    "gradeLevel" integer NOT NULL,
    category text NOT NULL,
    subjects jsonb NOT NULL DEFAULT '[]'::jsonb,
    strand text,
    "instructorId" text NOT NULL,
    "instructorName" text NOT NULL,
    description text NOT NULL DEFAULT '',
    "enrolledStudentIds" jsonb NOT NULL DEFAULT '[]'::jsonb,
    "totalStudents" integer NOT NULL DEFAULT 0,
    color text,
    "createdAt" timestamptz NOT NULL DEFAULT now(),
    -- Optional backward-compatible fields used by the current API.
    code text,
    subject text,
    schedule text,
    room text,
    CONSTRAINT class_sections_grade_level_check
        CHECK ("gradeLevel" BETWEEN 7 AND 12),
    CONSTRAINT class_sections_category_check
        CHECK (category IN ('JUNIOR_HIGH', 'SENIOR_HIGH')),
    CONSTRAINT class_sections_grade_category_check
        CHECK (
            ("gradeLevel" <= 10 AND category = 'JUNIOR_HIGH')
            OR ("gradeLevel" >= 11 AND category = 'SENIOR_HIGH')
        ),
    CONSTRAINT class_sections_strand_check
        CHECK (
            strand IS NULL
            OR strand IN ('STEM', 'ABM', 'HUMSS', 'TVL', 'GAS')
        ),
    CONSTRAINT class_sections_subjects_array_check
        CHECK (jsonb_typeof(subjects) = 'array'),
    CONSTRAINT class_sections_enrolled_students_array_check
        CHECK (jsonb_typeof("enrolledStudentIds") = 'array'),
    CONSTRAINT class_sections_total_students_check
        CHECK ("totalStudents" >= 0),
    CONSTRAINT class_sections_name_nonempty_check
        CHECK (length(trim("sectionName")) > 0),
    CONSTRAINT class_sections_instructor_id_nonempty_check
        CHECK (length(trim("instructorId")) > 0)
);

CREATE INDEX IF NOT EXISTS class_sections_instructor_id_idx
    ON public.class_sections ("instructorId");
CREATE INDEX IF NOT EXISTS class_sections_grade_level_idx
    ON public.class_sections ("gradeLevel");
CREATE INDEX IF NOT EXISTS class_sections_created_at_idx
    ON public.class_sections ("createdAt" DESC);

CREATE TABLE IF NOT EXISTS public.class_sessions (
    id text PRIMARY KEY,
    "classId" text NOT NULL
        REFERENCES public.class_sections(id) ON DELETE CASCADE,
    "classCode" text,
    "sectionName" text NOT NULL,
    "gradeLevel" integer NOT NULL,
    category text NOT NULL,
    subject text NOT NULL,
    title text NOT NULL,
    date date NOT NULL,
    "startTime" text NOT NULL,
    "endTime" text NOT NULL,
    room text,
    status text NOT NULL DEFAULT 'ACTIVE',
    "allowGeofence" boolean NOT NULL DEFAULT false,
    latitude double precision,
    longitude double precision,
    "radiusMeters" integer,
    "attendedCount" integer NOT NULL DEFAULT 0,
    "totalExpectedCount" integer NOT NULL DEFAULT 0,
    CONSTRAINT class_sessions_grade_level_check
        CHECK ("gradeLevel" BETWEEN 7 AND 12),
    CONSTRAINT class_sessions_category_check
        CHECK (category IN ('JUNIOR_HIGH', 'SENIOR_HIGH')),
    CONSTRAINT class_sessions_grade_category_check
        CHECK (
            ("gradeLevel" <= 10 AND category = 'JUNIOR_HIGH')
            OR ("gradeLevel" >= 11 AND category = 'SENIOR_HIGH')
        ),
    CONSTRAINT class_sessions_status_check
        CHECK (status IN ('UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT class_sessions_subject_nonempty_check
        CHECK (length(trim(subject)) > 0),
    CONSTRAINT class_sessions_title_nonempty_check
        CHECK (length(trim(title)) > 0),
    CONSTRAINT class_sessions_start_time_nonempty_check
        CHECK (length(trim("startTime")) > 0),
    CONSTRAINT class_sessions_end_time_nonempty_check
        CHECK (length(trim("endTime")) > 0),
    CONSTRAINT class_sessions_latitude_check
        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CONSTRAINT class_sessions_longitude_check
        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
    CONSTRAINT class_sessions_radius_meters_check
        CHECK ("radiusMeters" IS NULL OR "radiusMeters" > 0),
    CONSTRAINT class_sessions_attended_count_check
        CHECK ("attendedCount" >= 0),
    CONSTRAINT class_sessions_total_expected_count_check
        CHECK ("totalExpectedCount" >= 0)
);

CREATE INDEX IF NOT EXISTS class_sessions_class_id_idx
    ON public.class_sessions ("classId");
CREATE INDEX IF NOT EXISTS class_sessions_date_idx
    ON public.class_sessions (date DESC);
CREATE INDEX IF NOT EXISTS class_sessions_status_idx
    ON public.class_sessions (status);
CREATE INDEX IF NOT EXISTS class_sessions_class_date_idx
    ON public.class_sessions ("classId", date DESC);

CREATE TABLE IF NOT EXISTS public.attendance_records (
    id text PRIMARY KEY,
    "sessionId" text NOT NULL
        REFERENCES public.class_sessions(id) ON DELETE CASCADE,
    "classId" text NOT NULL
        REFERENCES public.class_sections(id) ON DELETE CASCADE,
    "classCode" text NOT NULL DEFAULT '',
    "sectionName" text NOT NULL,
    subject text NOT NULL,
    "gradeLevel" integer NOT NULL,
    category text NOT NULL,
    "studentId" text NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,
    "studentName" text NOT NULL,
    "studentEmail" text NOT NULL DEFAULT '',
    "studentNumber" text,
    "checkInTime" timestamptz NOT NULL DEFAULT now(),
    status text NOT NULL,
    method text NOT NULL,
    "verifiedLocation" jsonb,
    notes text,
    justification text,
    "justificationStatus" text,
    -- Optional backward-compatible aliases used by the shared TypeScript type.
    "courseId" text,
    "courseTitle" text,
    "courseCode" text,
    CONSTRAINT attendance_records_grade_level_check
        CHECK ("gradeLevel" BETWEEN 7 AND 12),
    CONSTRAINT attendance_records_category_check
        CHECK (category IN ('JUNIOR_HIGH', 'SENIOR_HIGH')),
    CONSTRAINT attendance_records_status_check
        CHECK (status IN ('PRESENT', 'LATE', 'ABSENT', 'EXCUSED')),
    CONSTRAINT attendance_records_method_check
        CHECK (method IN ('MANUAL_ENTRY', 'GEO_CHECKIN')),
    CONSTRAINT attendance_records_justification_status_check
        CHECK (
            "justificationStatus" IS NULL
            OR "justificationStatus" IN ('PENDING', 'APPROVED', 'REJECTED')
        ),
    CONSTRAINT attendance_records_verified_location_object_check
        CHECK (
            "verifiedLocation" IS NULL
            OR jsonb_typeof("verifiedLocation") = 'object'
        ),
    CONSTRAINT attendance_records_session_student_key
        UNIQUE ("sessionId", "studentId")
);

CREATE INDEX IF NOT EXISTS attendance_records_session_id_idx
    ON public.attendance_records ("sessionId");
CREATE INDEX IF NOT EXISTS attendance_records_student_id_idx
    ON public.attendance_records ("studentId");
CREATE INDEX IF NOT EXISTS attendance_records_class_id_idx
    ON public.attendance_records ("classId");
CREATE INDEX IF NOT EXISTS attendance_records_check_in_time_idx
    ON public.attendance_records ("checkInTime" DESC);
CREATE INDEX IF NOT EXISTS attendance_records_status_idx
    ON public.attendance_records (status);
CREATE INDEX IF NOT EXISTS attendance_records_session_status_idx
    ON public.attendance_records ("sessionId", status);

CREATE TABLE IF NOT EXISTS public.excuses (
    id text PRIMARY KEY,
    "studentId" text NOT NULL,
    "studentName" text,
    "classId" text NOT NULL,
    "className" text,
    "instructorId" text,
    reason text NOT NULL,
    "evidenceDataUrl" text,
    status text NOT NULL DEFAULT 'PENDING',
    "createdAt" timestamptz NOT NULL DEFAULT now(),
    "dateOfAbsence" date NOT NULL,
    CONSTRAINT excuses_status_check
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    CONSTRAINT excuses_reason_nonempty_check
        CHECK (length(trim(reason)) > 0),
    CONSTRAINT excuses_student_id_nonempty_check
        CHECK (length(trim("studentId")) > 0),
    CONSTRAINT excuses_class_id_nonempty_check
        CHECK (length(trim("classId")) > 0)
);

CREATE INDEX IF NOT EXISTS excuses_student_id_idx
    ON public.excuses ("studentId");
CREATE INDEX IF NOT EXISTS excuses_class_id_idx
    ON public.excuses ("classId");
CREATE INDEX IF NOT EXISTS excuses_instructor_id_idx
    ON public.excuses ("instructorId");
CREATE INDEX IF NOT EXISTS excuses_status_idx
    ON public.excuses (status);
CREATE INDEX IF NOT EXISTS excuses_date_of_absence_idx
    ON public.excuses ("dateOfAbsence");
CREATE INDEX IF NOT EXISTS excuses_created_at_idx
    ON public.excuses ("createdAt" DESC);
