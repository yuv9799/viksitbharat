"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import {
  educationService,
  type AssessmentType,
  type CourseLevel,
  type CreateAssessment,
  type CreateCourse,
  type CreateStudent,
  type EnrollmentStatus,
} from "@/services/education";

const staffRoles = new Set(["teacher", "village_administrator", "super_admin"]);
const enrollmentStatuses: EnrollmentStatus[] = [
  "enrolled",
  "in_progress",
  "completed",
  "dropped",
];
const assessmentTypes: AssessmentType[] = [
  "quiz",
  "assignment",
  "midterm",
  "final",
  "practical",
];

function optionalText(form: FormData, key: string): string | undefined {
  return String(form.get(key) ?? "").trim() || undefined;
}

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "The service could not be reached. Check the API connection and try again.";
}

export default function EducationPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = staffRoles.has(user?.role ?? "");
  const canRead = canManage || user?.role === "resident";
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentSkip, setStudentSkip] = useState(0);
  const [notice, setNotice] = useState("");

  const courses = useQuery({
    queryKey: ["education", "courses"],
    queryFn: () => educationService.listCourses({ skip: 0, limit: 50 }),
    enabled: canRead,
  });
  const students = useQuery({
    queryKey: ["education", "students", studentSearch, studentSkip],
    queryFn: () =>
      educationService.listStudents({
        search: studentSearch.trim() || undefined,
        skip: studentSkip,
        limit: 20,
      }),
    enabled: canManage,
  });
  const selectedStudent = students.data?.items.find(
    (student) => student.id === selectedStudentId,
  );
  const assessments = useQuery({
    queryKey: ["education", "assessments", selectedStudentId],
    queryFn: () => educationService.listAssessments(selectedStudentId),
    enabled: Boolean(selectedStudentId),
  });
  const progress = useQuery({
    queryKey: ["education", "progress", selectedStudentId],
    queryFn: () => educationService.getProgress(selectedStudentId),
    enabled: Boolean(selectedStudentId),
  });
  const recommendations = useQuery({
    queryKey: ["education", "recommendations", selectedStudentId],
    queryFn: () => educationService.getRecommendations(selectedStudentId),
    enabled: Boolean(selectedStudentId),
  });

  const createCourse = useMutation({
    mutationFn: educationService.createCourse,
    onSuccess: async () => {
      setNotice("Course created.");
      await queryClient.invalidateQueries({ queryKey: ["education", "courses"] });
    },
  });
  const registerStudent = useMutation({
    mutationFn: educationService.registerStudent,
    onSuccess: async (student) => {
      setSelectedStudentId(student.id);
      setNotice("Student enrolled.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["education", "students"] }),
        queryClient.invalidateQueries({ queryKey: ["education", "courses"] }),
      ]);
    },
  });
  const createAssessment = useMutation({
    mutationFn: educationService.createAssessment,
    onSuccess: async () => {
      setNotice("Assessment saved and learning progress recalculated.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["education", "assessments"] }),
        queryClient.invalidateQueries({ queryKey: ["education", "progress"] }),
        queryClient.invalidateQueries({ queryKey: ["education", "recommendations"] }),
      ]);
    },
  });
  const updateStudentStatus = useMutation({
    mutationFn: ({
      studentId,
      status,
    }: {
      studentId: string;
      status: EnrollmentStatus;
    }) => educationService.updateStudentStatus(studentId, status),
    onSuccess: async () => {
      setNotice("Enrollment status updated.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["education", "students"] }),
        queryClient.invalidateQueries({ queryKey: ["education", "courses"] }),
        queryClient.invalidateQueries({ queryKey: ["education", "progress"] }),
        queryClient.invalidateQueries({ queryKey: ["education", "recommendations"] }),
      ]);
    },
  });
  const updateCourse = useMutation({
    mutationFn: ({
      courseId,
      isActive,
    }: {
      courseId: string;
      isActive: boolean;
    }) => educationService.updateCourse(courseId, { is_active: isActive }),
    onSuccess: async () => {
      setNotice("Course availability updated.");
      await queryClient.invalidateQueries({ queryKey: ["education", "courses"] });
    },
  });

  async function submitCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: CreateCourse = {
      title: String(form.get("title") ?? "").trim(),
      description: optionalText(form, "description"),
      level: String(form.get("level")) as CourseLevel,
      subject: optionalText(form, "subject"),
      ...(user?.role === "super_admin"
        ? { village_id: optionalText(form, "village_id") }
        : {}),
    };
    await createCourse.mutateAsync(payload);
    formElement.reset();
  }

  async function submitStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: CreateStudent = {
      enrollment_number: String(form.get("enrollment_number") ?? "").trim(),
      first_name: String(form.get("first_name") ?? "").trim(),
      last_name: optionalText(form, "last_name"),
      grade_level: optionalText(form, "grade_level"),
      course_id: optionalText(form, "course_id"),
      ...(user?.role === "super_admin"
        ? { village_id: optionalText(form, "village_id") }
        : {}),
    };
    await registerStudent.mutateAsync(payload);
    formElement.reset();
  }

  async function submitAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedStudent) return;
    const obtained = optionalNumber(form, "obtained_marks");
    const payload: CreateAssessment = {
      student_id: selectedStudent.id,
      course_id: selectedStudent.course_id ?? undefined,
      assessment_type: String(form.get("assessment_type")) as AssessmentType,
      total_marks: Number(form.get("total_marks")),
      obtained_marks: obtained,
      feedback: optionalText(form, "feedback"),
    };
    await createAssessment.mutateAsync(payload);
    formElement.reset();
  }

  const mutationError =
    createCourse.error ??
    registerStudent.error ??
    createAssessment.error ??
    updateStudentStatus.error ??
    updateCourse.error;

  if (!canRead) {
    return (
      <section className="surface p-6" role="alert">
        <h2 className="text-xl font-bold">Learning Hub unavailable</h2>
        <p className="mt-2 text-sm text-slate-600">
          Course records are available to village residents. Student and
          assessment records are restricted to teachers and administrators.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">Digital Learning Hub</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Courses and learning progress
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Manage village courses, student enrollment and teacher-entered
          assessments. Suggestions are based on saved enrollment and assessment
          records; they are not AI predictions.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {notice}
        </p>
      )}
      {mutationError && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {errorText(mutationError)}
        </p>
      )}
      {courses.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          Courses could not be loaded: {errorText(courses.error)}
        </p>
      )}

      {canManage && (
        <section className="surface p-5 sm:p-6">
          <h3 className="font-bold">Create a course</h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={submitCourse}>
            <label className="text-sm font-medium">
              Title
              <input className="field mt-1" maxLength={255} name="title" required />
            </label>
            <label className="text-sm font-medium">
              Subject
              <input className="field mt-1" maxLength={100} name="subject" />
            </label>
            <label className="text-sm font-medium">
              Level
              <select className="field mt-1" name="level">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              Description
              <input className="field mt-1" name="description" />
            </label>
            {user?.role === "super_admin" && (
              <label className="text-sm font-medium">
                Village ID
                <input className="field mt-1" name="village_id" required />
              </label>
            )}
            <button className="button-primary sm:col-span-2 lg:col-span-4 lg:justify-self-start" disabled={createCourse.isPending} type="submit">
              {createCourse.isPending ? "Creating…" : "Create course"}
            </button>
          </form>
        </section>
      )}

      <section className="surface p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold">Available courses</h3>
            <p className="mt-1 text-sm text-slate-500">
              {courses.data ? `${courses.data.total} active course${courses.data.total === 1 ? "" : "s"}` : "Connected to the village course API"}
            </p>
          </div>
        </div>
        {courses.isPending ? (
          <p className="mt-4 text-sm text-slate-500" role="status">Loading courses…</p>
        ) : courses.data?.items.length ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {courses.data.items.map((course) => (
              <article className="rounded-xl border border-slate-100 p-4" key={course.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-semibold">{course.title}</h4>
                    <p className="mt-1 text-xs capitalize text-slate-500">
                      {course.subject || "General"} · {course.level}
                    </p>
                  </div>
                  {canManage && (
                    <button
                      className="text-xs font-medium text-[var(--brand)] underline"
                      disabled={updateCourse.isPending}
                      onClick={() => updateCourse.mutate({ courseId: course.id, isActive: !course.is_active })}
                      type="button"
                    >
                      {course.is_active ? "Deactivate" : "Activate"}
                    </button>
                  )}
                </div>
                {course.description && (
                  <p className="mt-3 text-sm text-slate-600">{course.description}</p>
                )}
                {canManage && (
                  <p className="mt-3 text-xs text-slate-500">
                    {course.total_students ?? 0} enrolled · {course.completed_students ?? 0} completed
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
            No active courses are available in this village.
          </p>
        )}
      </section>

      {canManage && (
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="surface p-5 sm:p-6">
            <h3 className="font-bold">Register a student</h3>
            <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={submitStudent}>
              <label className="text-sm font-medium">
                Enrollment number
                <input className="field mt-1" maxLength={50} name="enrollment_number" required />
              </label>
              <label className="text-sm font-medium">
                First name
                <input className="field mt-1" maxLength={100} name="first_name" required />
              </label>
              <label className="text-sm font-medium">
                Last name
                <input className="field mt-1" maxLength={100} name="last_name" />
              </label>
              <label className="text-sm font-medium">
                Grade
                <input className="field mt-1" maxLength={50} name="grade_level" />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Course
                <select className="field mt-1" name="course_id">
                  <option value="">Not assigned yet</option>
                  {courses.data?.items.map((course) => (
                    <option key={course.id} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </label>
              {user?.role === "super_admin" && (
                <label className="text-sm font-medium sm:col-span-2">
                  Village ID
                  <input className="field mt-1" name="village_id" required />
                </label>
              )}
              <button className="button-primary sm:col-span-2 sm:justify-self-start" disabled={registerStudent.isPending} type="submit">
                {registerStudent.isPending ? "Registering…" : "Register student"}
              </button>
            </form>
          </section>

          <section className="surface p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">Learning progress</h3>
                <p className="mt-1 text-sm text-slate-500">Student records are restricted to school staff.</p>
              </div>
              {progress.data && (
                <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-blue-900">
                  {progress.data.assessment_count} assessment{progress.data.assessment_count === 1 ? "" : "s"}
                  {" · "}
                  {progress.data.average_percentage === null ? "No scored assessments" : `Average ${progress.data.average_percentage}%`}
                </div>
              )}
            </div>
            <label className="mt-4 block text-sm font-medium">
              Search students
              <input
                className="field mt-1"
                onChange={(event) => {
                  setStudentSearch(event.target.value);
                  setStudentSkip(0);
                  setSelectedStudentId("");
                }}
                placeholder="Name or enrollment number"
                value={studentSearch}
              />
            </label>
            <label className="mt-3 block text-sm font-medium">
              Student
              <select
                className="field mt-1"
                onChange={(event) => setSelectedStudentId(event.target.value)}
                value={selectedStudentId}
              >
                <option value="">Select a student</option>
                {students.data?.items.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.first_name} {student.last_name ?? ""} · {student.enrollment_number}
                  </option>
                ))}
              </select>
            </label>
            {students.error && (
              <p className="mt-3 text-sm text-red-700" role="alert">
                Student records could not be loaded: {errorText(students.error)}
              </p>
            )}
            {students.data && (
              <div className="mt-2 flex items-center justify-between">
                <button
                  className="rounded-lg px-3 py-2 text-sm disabled:opacity-40"
                  disabled={studentSkip === 0 || students.isFetching}
                  onClick={() => setStudentSkip((skip) => Math.max(0, skip - 20))}
                  type="button"
                >
                  Previous
                </button>
                <span className="text-xs text-slate-500">
                  {students.data.total === 0 ? "No records" : `Showing ${studentSkip + 1}–${studentSkip + students.data.items.length} of ${students.data.total}`}
                </span>
                <button
                  className="rounded-lg px-3 py-2 text-sm disabled:opacity-40"
                  disabled={studentSkip + 20 >= students.data.total || students.isFetching}
                  onClick={() => setStudentSkip((skip) => skip + 20)}
                  type="button"
                >
                  Next
                </button>
              </div>
            )}

            {selectedStudent && (
              <>
                <div className="mt-4 rounded-xl border border-slate-100 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{selectedStudent.first_name} {selectedStudent.last_name ?? ""}</p>
                      <p className="text-xs text-slate-500">{selectedStudent.grade_level || "Grade not recorded"} · {selectedStudent.status.replace(/_/g, " ")}</p>
                    </div>
                    <label className="text-xs font-medium text-slate-600">
                      Enrollment status
                      <select
                        className="field mt-1"
                        disabled={updateStudentStatus.isPending}
                        onChange={(event) => updateStudentStatus.mutate({
                          studentId: selectedStudent.id,
                          status: event.target.value as EnrollmentStatus,
                        })}
                        value={selectedStudent.status}
                      >
                        {enrollmentStatuses.map((status) => (
                          <option key={status} value={status}>{status.replace(/_/g, " ")}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>

                {recommendations.data?.map((recommendation) => (
                  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950" key={recommendation.basis}>
                    <span className="font-semibold">Next-step suggestion:</span> {recommendation.message}
                    <span className="mt-1 block text-xs text-amber-800">Based on {recommendation.basis}.</span>
                  </p>
                ))}

                <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={submitAssessment}>
                  <h4 className="font-semibold sm:col-span-2">Record an assessment</h4>
                  <label className="text-sm font-medium">
                    Assessment type
                    <select className="field mt-1" name="assessment_type">
                      {assessmentTypes.map((type) => (
                        <option key={type} value={type}>{type.replace(/_/g, " ")}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Total marks
                    <input className="field mt-1" min="1" name="total_marks" required type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Marks obtained (optional)
                    <input className="field mt-1" min="0" name="obtained_marks" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Feedback
                    <input className="field mt-1" name="feedback" />
                  </label>
                  <button className="button-primary sm:col-span-2 sm:justify-self-start" disabled={createAssessment.isPending} type="submit">
                    {createAssessment.isPending ? "Saving…" : "Save assessment"}
                  </button>
                </form>

                <div className="mt-4">
                  <h4 className="font-semibold">Recent assessments</h4>
                  {assessments.error && (
                    <p className="mt-2 text-sm text-red-700" role="alert">
                      Assessments could not be loaded: {errorText(assessments.error)}
                    </p>
                  )}
                  {assessments.data?.items.length ? (
                    <ul className="mt-2 divide-y divide-slate-100">
                      {assessments.data.items.map((assessment) => (
                        <li className="flex flex-wrap justify-between gap-2 py-3 text-sm" key={assessment.id}>
                          <span>{assessment.assessment_type.replace(/_/g, " ")} · {new Date(assessment.assessment_date).toLocaleDateString()}</span>
                          <span className="font-medium">
                            {assessment.obtained_marks === null
                              ? `${assessment.total_marks} total`
                              : `${assessment.obtained_marks}/${assessment.total_marks} · ${assessment.percentage}%`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : !assessments.isPending ? (
                    <p className="mt-2 text-sm text-slate-500">No assessments recorded.</p>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500" role="status">Loading assessments…</p>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function optionalNumber(form: FormData, key: string): number | undefined {
  const value = String(form.get(key) ?? "").trim();
  return value === "" ? undefined : Number(value);
}
