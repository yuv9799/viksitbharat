"""Request and response contracts for the Digital Learning Hub."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

CourseLevelValue = Literal["beginner", "intermediate", "advanced", "expert"]
CourseStatusValue = Literal["enrolled", "in_progress", "completed", "dropped"]
AssessmentTypeValue = Literal["quiz", "assignment", "midterm", "final", "practical"]


class CourseCreate(BaseModel):
    village_id: UUID | None = None
    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    level: CourseLevelValue = "beginner"
    subject: str | None = Field(default=None, max_length=100)


class Course(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    village_id: UUID
    title: str
    description: str | None
    level: CourseLevelValue
    subject: str | None
    teacher_id: UUID | None
    total_students: int | None
    completed_students: int | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @field_validator("level", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class CoursePage(BaseModel):
    items: list[Course]
    total: int
    skip: int
    limit: int


class CourseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    level: CourseLevelValue | None = None
    subject: str | None = Field(default=None, max_length=100)
    is_active: bool | None = None


class StudentCreate(BaseModel):
    village_id: UUID | None = None
    household_id: UUID | None = None
    enrollment_number: str = Field(min_length=1, max_length=50)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    date_of_birth: date | None = None
    gender: str | None = Field(default=None, max_length=50)
    grade_level: str | None = Field(default=None, max_length=50)
    course_id: UUID | None = None


class Student(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    village_id: UUID
    household_id: UUID | None
    enrollment_number: str
    first_name: str
    last_name: str | None
    date_of_birth: date | None
    gender: str | None
    grade_level: str | None
    course_id: UUID | None
    status: CourseStatusValue
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @field_validator("status", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class StudentPage(BaseModel):
    items: list[Student]
    total: int
    skip: int
    limit: int


class StudentStatusUpdate(BaseModel):
    status: CourseStatusValue


class AssessmentCreate(BaseModel):
    student_id: UUID
    course_id: UUID | None = None
    assessment_type: AssessmentTypeValue
    total_marks: int = Field(ge=1)
    obtained_marks: int | None = Field(default=None, ge=0)
    assessment_date: datetime | None = None
    feedback: str | None = None


class Assessment(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    student_id: UUID
    course_id: UUID | None
    assessment_type: AssessmentTypeValue
    total_marks: int
    obtained_marks: int | None
    percentage: float | None
    assessment_date: datetime
    feedback: str | None

    @field_validator("assessment_type", mode="before")
    @classmethod
    def enum_to_value(cls, value):
        return value.value if hasattr(value, "value") else value


class AssessmentPage(BaseModel):
    items: list[Assessment]
    total: int
    skip: int
    limit: int


class StudentProgress(BaseModel):
    student_id: UUID
    course_id: UUID | None
    status: CourseStatusValue
    assessment_count: int
    average_percentage: float | None


class LearningRecommendation(BaseModel):
    student_id: UUID
    message: str
    basis: str
