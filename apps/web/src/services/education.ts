import { request, type Page } from "@/lib/api";

export type CourseLevel = "beginner" | "intermediate" | "advanced" | "expert";
export type EnrollmentStatus = "enrolled" | "in_progress" | "completed" | "dropped";
export type AssessmentType = "quiz" | "assignment" | "midterm" | "final" | "practical";

export interface Course {
  id: string;
  village_id: string;
  title: string;
  description: string | null;
  level: CourseLevel;
  subject: string | null;
  teacher_id: string | null;
  total_students: number | null;
  completed_students: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  village_id: string;
  household_id: string | null;
  enrollment_number: string;
  first_name: string;
  last_name: string | null;
  date_of_birth: string | null;
  gender: string | null;
  grade_level: string | null;
  course_id: string | null;
  status: EnrollmentStatus;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Assessment {
  id: string;
  student_id: string;
  course_id: string | null;
  assessment_type: AssessmentType;
  total_marks: number;
  obtained_marks: number | null;
  percentage: number | null;
  assessment_date: string;
  feedback: string | null;
}

export interface StudentProgress {
  student_id: string;
  course_id: string | null;
  status: EnrollmentStatus;
  assessment_count: number;
  average_percentage: number | null;
}

export interface LearningRecommendation {
  student_id: string;
  message: string;
  basis: string;
}

export interface CreateCourse {
  village_id?: string;
  title: string;
  description?: string;
  level: CourseLevel;
  subject?: string;
}

export interface CreateStudent {
  village_id?: string;
  enrollment_number: string;
  first_name: string;
  last_name?: string;
  grade_level?: string;
  course_id?: string;
}

export interface CreateAssessment {
  student_id: string;
  course_id?: string;
  assessment_type: AssessmentType;
  total_marks: number;
  obtained_marks?: number;
  feedback?: string;
}

function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const educationService = {
  listCourses(params: { skip?: number; limit?: number } = {}): Promise<Page<Course>> {
    return request(`/education/courses${queryString(params)}`);
  },
  createCourse(data: CreateCourse): Promise<Course> {
    return request("/education/courses", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateCourse(courseId: string, data: { is_active: boolean }): Promise<Course> {
    return request(`/education/courses/${courseId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  listStudents(params: {
    search?: string;
    skip?: number;
    limit?: number;
  } = {}): Promise<Page<Student>> {
    return request(`/education/students${queryString(params)}`);
  },
  registerStudent(data: CreateStudent): Promise<Student> {
    return request("/education/students", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateStudentStatus(studentId: string, status: EnrollmentStatus): Promise<Student> {
    return request(`/education/students/${studentId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  listAssessments(studentId: string): Promise<Page<Assessment>> {
    return request(`/education/assessments${queryString({ student_id: studentId })}`);
  },
  createAssessment(data: CreateAssessment): Promise<Assessment> {
    return request("/education/assessments", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  getProgress(studentId: string): Promise<StudentProgress> {
    return request(`/education/students/${studentId}/progress`);
  },
  getRecommendations(studentId: string): Promise<LearningRecommendation[]> {
    return request(`/education/students/${studentId}/recommendations`);
  },
};
