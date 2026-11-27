"""Role-scoped Digital Learning Hub courses, learners and assessments."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...core.permissions import get_current_user, require_roles
from ...models.education import (
    Assessment as AssessmentModel,
    AssessmentType,
    Course as CourseModel,
    CourseLevel,
    CourseStatus,
    Student as StudentModel,
)
from ...models.household import Household
from ...models.user import User, UserRole
from ...models.village import Village
from ...schemas.education import (
    Assessment,
    AssessmentCreate,
    AssessmentPage,
    Course,
    CourseCreate,
    CoursePage,
    CourseUpdate,
    LearningRecommendation,
    Student,
    StudentCreate,
    StudentPage,
    StudentProgress,
    StudentStatusUpdate,
)

education_router = APIRouter(prefix="/education", tags=["Digital Learning Hub"])

EDUCATION_STAFF = (
    UserRole.TEACHER,
    UserRole.VILLAGE_ADMINISTRATOR,
    UserRole.SUPER_ADMIN,
)
COURSE_READERS = (*EDUCATION_STAFF, UserRole.RESIDENT)


def _course_query(db: Session, user: User):
    query = db.query(CourseModel)
    if user.role == UserRole.SUPER_ADMIN:
        return query
    if user.role in (UserRole.TEACHER, UserRole.VILLAGE_ADMINISTRATOR):
        if user.village_id is None:
            raise HTTPException(
                status_code=403,
                detail="Your account is not assigned to a village",
            )
        return query.filter(CourseModel.village_id == user.village_id)
    if user.role == UserRole.RESIDENT and user.village_id is not None:
        return query.filter(CourseModel.village_id == user.village_id)
    raise HTTPException(status_code=403, detail="Course access is restricted")


def _student_query(db: Session, user: User):
    if user.role == UserRole.SUPER_ADMIN:
        return db.query(StudentModel)
    if user.role not in (UserRole.TEACHER, UserRole.VILLAGE_ADMINISTRATOR):
        raise HTTPException(status_code=403, detail="Student records are restricted")
    if user.village_id is None:
        raise HTTPException(
            status_code=403,
            detail="Your account is not assigned to a village",
        )
    return db.query(StudentModel).filter(StudentModel.village_id == user.village_id)


def _student_for_user(db: Session, student_id: UUID, user: User) -> StudentModel:
    student = _student_query(db, user).filter(StudentModel.id == student_id).first()
    if student is None:
        raise HTTPException(status_code=404, detail="Student not found")
    return student


@education_router.get("/courses", response_model=CoursePage)
def list_courses(
    include_inactive: bool = False,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role not in COURSE_READERS:
        raise HTTPException(status_code=403, detail="Course access is restricted")
    query = _course_query(db, current_user)
    if not include_inactive:
        query = query.filter(CourseModel.is_active.is_(True))
    total = query.count()
    items = (
        query.order_by(CourseModel.title)
        .offset(skip)
        .limit(limit)
        .all()
    )
    return CoursePage(items=items, total=total, skip=skip, limit=limit)


@education_router.post(
    "/courses",
    response_model=Course,
    status_code=status.HTTP_201_CREATED,
)
def create_course(
    data: CourseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*EDUCATION_STAFF)),
):
    village_id = current_user.village_id
    if current_user.role == UserRole.SUPER_ADMIN:
        village_id = data.village_id
    elif data.village_id is not None and data.village_id != current_user.village_id:
        raise HTTPException(status_code=403, detail="Village is outside your access")
    if village_id is None:
        raise HTTPException(status_code=422, detail="A village must be assigned")
    if db.query(Village.id).filter(Village.id == village_id).first() is None:
        raise HTTPException(status_code=404, detail="Village not found")
    course = CourseModel(
        village_id=village_id,
        title=data.title,
        description=data.description,
        level=CourseLevel(data.level),
        subject=data.subject,
        teacher_id=current_user.id,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@education_router.patch("/courses/{course_id}", response_model=Course)
def update_course(
    course_id: UUID,
    data: CourseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*EDUCATION_STAFF)),
):
    course = _course_query(db, current_user).filter(CourseModel.id == course_id).first()
    if course is None:
        raise HTTPException(status_code=404, detail="Course not found")
    if (
        current_user.role == UserRole.TEACHER
        and course.teacher_id != current_user.id
    ):
        raise HTTPException(status_code=403, detail="Course is managed by another teacher")
    values = data.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(status_code=422, detail="Provide at least one course field")
    if values.get("level") is not None:
        values["level"] = CourseLevel(values["level"])
    for field, value in values.items():
        setattr(course, field, value)
    db.commit()
    db.refresh(course)
    return course


@education_router.get("/students", response_model=StudentPage)
def list_students(
    course_id: UUID | None = None,
    search: str | None = Query(default=None, min_length=1, max_length=100),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = _student_query(db, current_user)
    if course_id is not None:
        query = query.filter(StudentModel.course_id == course_id)
    if search:
        query = query.filter(
            StudentModel.first_name.ilike(f"%{search}%")
            | StudentModel.last_name.ilike(f"%{search}%")
            | StudentModel.enrollment_number.ilike(f"%{search}%")
        )
    total = query.count()
    items = (
        query.order_by(StudentModel.first_name, StudentModel.last_name)
        .offset(skip)
        .limit(limit)
        .all()
    )
    return StudentPage(items=items, total=total, skip=skip, limit=limit)


@education_router.post(
    "/students",
    response_model=Student,
    status_code=status.HTTP_201_CREATED,
)
def register_student(
    data: StudentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*EDUCATION_STAFF)),
):
    village_id = current_user.village_id
    if current_user.role == UserRole.SUPER_ADMIN:
        village_id = data.village_id
    elif data.village_id is not None and data.village_id != current_user.village_id:
        raise HTTPException(status_code=403, detail="Village is outside your access")
    if village_id is None:
        raise HTTPException(status_code=422, detail="A village must be assigned")
    if db.query(Village.id).filter(Village.id == village_id).first() is None:
        raise HTTPException(status_code=404, detail="Village not found")
    if (
        db.query(StudentModel.id)
        .filter(StudentModel.enrollment_number == data.enrollment_number)
        .first()
        is not None
    ):
        raise HTTPException(status_code=409, detail="Enrollment number is already in use")

    if data.household_id is not None:
        household = (
            db.query(Household)
            .filter(Household.id == data.household_id)
            .first()
        )
        if household is None:
            raise HTTPException(status_code=404, detail="Household not found")
        if household.village_id != village_id:
            raise HTTPException(status_code=403, detail="Household is outside the village")

    course = None
    if data.course_id is not None:
        course = (
            db.query(CourseModel)
            .filter(CourseModel.id == data.course_id)
            .first()
        )
        if course is None:
            raise HTTPException(status_code=404, detail="Course not found")
        if course.village_id != village_id or not course.is_active:
            raise HTTPException(status_code=403, detail="Course is not available in the village")

    student = StudentModel(
        **data.model_dump(exclude={"village_id", "course_id"}),
        village_id=village_id,
        course_id=course.id if course else None,
    )
    db.add(student)
    if course is not None:
        course.total_students = (course.total_students or 0) + 1
    db.commit()
    db.refresh(student)
    return student


@education_router.patch("/students/{student_id}/status", response_model=Student)
def update_student_status(
    student_id: UUID,
    data: StudentStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*EDUCATION_STAFF)),
):
    student = _student_for_user(db, student_id, current_user)
    old_status = student.status
    new_status = CourseStatus(data.status)
    if old_status != new_status and student.course_id is not None:
        course = (
            db.query(CourseModel)
            .filter(CourseModel.id == student.course_id)
            .first()
        )
        if course is not None:
            if old_status == CourseStatus.COMPLETED:
                course.completed_students = max((course.completed_students or 0) - 1, 0)
            if new_status == CourseStatus.COMPLETED:
                course.completed_students = (course.completed_students or 0) + 1
    student.status = new_status
    db.commit()
    db.refresh(student)
    return student


@education_router.get("/assessments", response_model=AssessmentPage)
def list_assessments(
    student_id: UUID | None = None,
    course_id: UUID | None = None,
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    students = _student_query(db, current_user)
    query = (
        db.query(AssessmentModel)
        .join(StudentModel, AssessmentModel.student_id == StudentModel.id)
        .filter(StudentModel.id.in_(students.with_entities(StudentModel.id)))
    )
    if student_id is not None:
        _student_for_user(db, student_id, current_user)
        query = query.filter(AssessmentModel.student_id == student_id)
    if course_id is not None:
        query = query.filter(AssessmentModel.course_id == course_id)
    total = query.count()
    items = (
        query.order_by(AssessmentModel.assessment_date.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return AssessmentPage(items=items, total=total, skip=skip, limit=limit)


@education_router.post(
    "/assessments",
    response_model=Assessment,
    status_code=status.HTTP_201_CREATED,
)
def create_assessment(
    data: AssessmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(*EDUCATION_STAFF)),
):
    student = _student_for_user(db, data.student_id, current_user)
    if data.obtained_marks is not None and data.obtained_marks > data.total_marks:
        raise HTTPException(
            status_code=422,
            detail="Obtained marks cannot exceed total marks",
        )
    course_id = data.course_id or student.course_id
    if course_id is not None:
        course = db.query(CourseModel).filter(CourseModel.id == course_id).first()
        if course is None:
            raise HTTPException(status_code=404, detail="Course not found")
        if course.village_id != student.village_id:
            raise HTTPException(status_code=403, detail="Course is outside the student's village")
        if student.course_id is not None and student.course_id != course.id:
            raise HTTPException(status_code=403, detail="Student is not enrolled in this course")

    assessment = AssessmentModel(
        student_id=student.id,
        course_id=course_id,
        assessment_type=AssessmentType(data.assessment_type),
        total_marks=data.total_marks,
        obtained_marks=data.obtained_marks,
        percentage=(
            round(data.obtained_marks * 100 / data.total_marks, 2)
            if data.obtained_marks is not None
            else None
        ),
        assessment_date=data.assessment_date,
        feedback=data.feedback,
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


@education_router.get("/students/{student_id}/progress", response_model=StudentProgress)
def get_student_progress(
    student_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = _student_for_user(db, student_id, current_user)
    metrics = (
        db.query(
            func.count(AssessmentModel.id),
            func.avg(AssessmentModel.percentage),
        )
        .filter(AssessmentModel.student_id == student.id)
        .one()
    )
    return StudentProgress(
        student_id=student.id,
        course_id=student.course_id,
        status=student.status.value,
        assessment_count=metrics[0] or 0,
        average_percentage=(
            round(float(metrics[1]), 2) if metrics[1] is not None else None
        ),
    )


@education_router.get(
    "/students/{student_id}/recommendations",
    response_model=list[LearningRecommendation],
)
def get_learning_recommendations(
    student_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = _student_for_user(db, student_id, current_user)
    assessment_count = (
        db.query(func.count(AssessmentModel.id))
        .filter(AssessmentModel.student_id == student.id)
        .scalar()
        or 0
    )
    if student.status == CourseStatus.COMPLETED:
        message = "Review next-level course options with the learner."
        basis = "completed enrollment status"
    elif student.course_id is None:
        message = "Select an active course aligned with the learner's grade level."
        basis = "no course currently assigned"
    elif assessment_count == 0:
        message = "Record an initial assessment to begin tracking learning progress."
        basis = "no assessments recorded"
    else:
        message = "Review recent assessments with the learner and agree on a next goal."
        basis = "existing enrollment and assessment history"
    return [
        LearningRecommendation(
            student_id=student.id,
            message=message,
            basis=basis,
        )
    ]
