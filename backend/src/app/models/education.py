"""GramSakhi AI - Education Database Models"""

import enum
import uuid
from sqlalchemy import (
    UUID,
    Boolean,
    Column,
    Date,
    DateTime,
    Enum as SqlEnum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.sql import func

from ..core.database import Base


class CourseLevel(enum.Enum):
    """Course difficulty levels."""
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"
    EXPERT = "expert"


class CourseStatus(enum.Enum):
    """Course enrollment status."""
    ENROLLED = "enrolled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    DROPPED = "dropped"


class AssessmentType(enum.Enum):
    """Types of assessments."""
    QUIZ = "quiz"
    ASSIGNMENT = "assignment"
    MIDTERM = "midterm"
    FINAL = "final"
    PRACTICAL = "practical"


class Course(Base):
    """Course model for the Digital Learning Hub."""

    __tablename__ = "courses"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    level = Column(SqlEnum(CourseLevel), default=CourseLevel.BEGINNER)
    subject = Column(String(100), nullable=True)
    teacher_id = Column(
        UUID(True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    total_students = Column(Integer, nullable=True, default=0)
    completed_students = Column(Integer, nullable=True, default=0)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Indexes
    __table_args__ = (
        Index("ix_courses_village", "village_id"),
        Index("ix_courses_level", "level"),
        Index("ix_courses_subject", "subject"),
        Index("ix_courses_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert course to dictionary representation."""
        return {
            "id": str(self.id),
            "village_id": str(self.village_id) if self.village_id else None,
            "title": self.title,
            "description": self.description,
            "level": self.level.value if self.level else None,
            "subject": self.subject,
            "teacher_id": str(self.teacher_id) if self.teacher_id else None,
            "total_students": self.total_students,
            "completed_students": self.completed_students,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Student(Base):
    """Student model for tracking learning progress."""

    __tablename__ = "students"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    village_id = Column(
        UUID(True),
        ForeignKey("villages.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    household_id = Column(
        UUID(True),
        ForeignKey("households.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    enrollment_number = Column(String(50), unique=True, nullable=False, index=True)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=True)
    date_of_birth = Column(Date, nullable=True)
    gender = Column(String(50), nullable=True)
    grade_level = Column(String(50), nullable=True)
    course_id = Column(
        UUID(True),
        ForeignKey("courses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status = Column(SqlEnum(CourseStatus), default=CourseStatus.ENROLLED)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    # Indexes
    __table_args__ = (
        Index("ix_students_village", "village_id"),
        Index("ix_students_enrollment", "enrollment_number"),
        Index("ix_students_course", "course_id"),
        Index("ix_students_status", "status"),
        Index("ix_students_active", "is_active"),
    )

    def to_dict(self) -> dict:
        """Convert student to dictionary representation."""
        return {
            "id": str(self.id),
            "village_id": str(self.village_id) if self.village_id else None,
            "household_id": str(self.household_id) if self.household_id else None,
            "enrollment_number": self.enrollment_number,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "date_of_birth": (
                self.date_of_birth.isoformat() if self.date_of_birth else None
            ),
            "gender": self.gender,
            "grade_level": self.grade_level,
            "course_id": str(self.course_id) if self.course_id else None,
            "status": self.status.value if self.status else None,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Assessment(Base):
    """Assessment model for tracking student performance."""

    __tablename__ = "assessments"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    student_id = Column(
        UUID(True),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    course_id = Column(
        UUID(True),
        ForeignKey("courses.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    assessment_type = Column(SqlEnum(AssessmentType), nullable=False)
    total_marks = Column(Integer, nullable=False)
    obtained_marks = Column(Integer, nullable=True)
    percentage = Column(Float, nullable=True)
    assessment_date = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    feedback = Column(Text, nullable=True)

    # Indexes
    __table_args__ = (
        Index("ix_assessments_student", "student_id"),
        Index("ix_assessments_course", "course_id"),
        Index("ix_assessments_date", "assessment_date"),
        Index("ix_assessments_type", "assessment_type"),
    )

    def to_dict(self) -> dict:
        """Convert assessment to dictionary representation."""
        return {
            "id": str(self.id),
            "student_id": str(self.student_id) if self.student_id else None,
            "course_id": str(self.course_id) if self.course_id else None,
            "assessment_type": self.assessment_type.value
            if self.assessment_type
            else None,
            "total_marks": self.total_marks,
            "obtained_marks": self.obtained_marks,
            "percentage": self.percentage,
            "assessment_date": (
                self.assessment_date.isoformat() if self.assessment_date else None
            ),
            "feedback": self.feedback,
        }