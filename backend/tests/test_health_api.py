from datetime import datetime, timedelta, timezone
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.src.app import main
from backend.src.app.core.database import Base, get_db
from backend.src.app.core.security import create_access_token, hash_password
from backend.src.app.models.household import Household
from backend.src.app.models.resident import Gender, Resident
from backend.src.app.models.user import User, UserRole
from backend.src.app.models.village import Village, VillageType


@pytest.fixture
def api_client(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    test_sessions = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = test_sessions()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr(main, "engine", engine)
    main.app.dependency_overrides[get_db] = override_get_db
    with TestClient(main.app, base_url="http://localhost") as client:
        yield client, test_sessions
    main.app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()


def create_health_user(test_sessions, role=UserRole.HEALTHCARE_WORKER):
    db = test_sessions()
    village = Village(name=f"Sample {uuid.uuid4()}", type=VillageType.RURAL)
    db.add(village)
    db.flush()
    household = Household(village_id=village.id, household_code=str(uuid.uuid4()))
    db.add(household)
    db.flush()
    user = User(
        email=f"{uuid.uuid4()}@example.org",
        full_name="Health Worker",
        role=role,
        village_id=village.id,
        household_id=household.id,
        hashed_password=hash_password("safe-passphrase-2026"),
    )
    resident = Resident(
        village_id=village.id,
        household_id=household.id,
        aadhaar_number=str(uuid.uuid4()),
        first_name="Asha",
        last_name="Devi",
        gender=Gender.FEMALE,
        age=32,
        is_active=True,
    )
    db.add_all([user, resident])
    db.commit()
    token = create_access_token({"sub": user.email})
    result = {
        "token": token,
        "resident_id": str(resident.id),
        "village_id": str(village.id),
        "household_id": str(household.id),
        "email": user.email,
    }
    db.close()
    return result


def test_health_screening_is_persisted_and_scoped(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions)
    headers = {"Authorization": f"Bearer {account['token']}"}

    profiles = client.get("/api/v1/residents/", headers=headers)
    assert profiles.status_code == 200
    assert profiles.json()["total"] == 1
    assert "aadhaar_number" not in profiles.json()["items"][0]

    created = client.post(
        "/api/v1/health/screening",
        headers=headers,
        json={
            "resident_id": account["resident_id"],
            "risk_level": "high",
            "screening_status": "referral",
            "weight": 64,
            "height": 160,
            "symptoms_reported": "Persistent cough",
        },
    )
    assert created.status_code == 201
    record = created.json()
    assert record["risk_level"] == "high"
    assert record["bmi"] == 25.0
    assert record["screened_by"] is not None

    history = client.get(
        "/api/v1/health/screenings",
        headers=headers,
        params={"resident_id": account["resident_id"]},
    )
    assert history.status_code == 200
    assert history.json()["total"] == 1
    assert history.json()["items"][0]["id"] == record["id"]

    stats = client.get(
        f"/api/v1/health/village/{account['village_id']}/stats",
        headers=headers,
    )
    assert stats.status_code == 200
    assert stats.json() == {
        "residents": 1,
        "screenings": 1,
        "high_risk": 1,
        "pending_follow_up": 1,
    }


def test_health_api_rejects_anonymous_and_unauthorized_writes(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions, role=UserRole.TEACHER)

    anonymous = client.get("/api/v1/health/screenings")
    assert anonymous.status_code == 401

    forbidden = client.post(
        "/api/v1/health/screening",
        headers={"Authorization": f"Bearer {account['token']}"},
        json={"resident_id": account["resident_id"]},
    )
    assert forbidden.status_code == 403


def test_health_worker_cannot_read_residents_outside_assigned_village(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions)
    db = test_sessions()
    other_village = Village(name=f"Other {uuid.uuid4()}", type=VillageType.RURAL)
    db.add(other_village)
    db.flush()
    other_household = Household(
        village_id=other_village.id,
        household_code=str(uuid.uuid4()),
    )
    db.add(other_household)
    db.flush()
    other_resident = Resident(
        village_id=other_village.id,
        household_id=other_household.id,
        aadhaar_number=str(uuid.uuid4()),
        first_name="Other",
        gender=Gender.FEMALE,
        is_active=True,
    )
    db.add(other_resident)
    db.commit()
    other_resident_id = str(other_resident.id)
    db.close()
    headers = {"Authorization": f"Bearer {account['token']}"}

    profile = client.get(
        f"/api/v1/residents/{other_resident_id}",
        headers=headers,
    )
    screening = client.get(
        f"/api/v1/health/screening/{other_resident_id}",
        headers=headers,
    )
    assert profile.status_code == 403
    assert screening.status_code == 403


def test_public_registration_cannot_assign_staff_roles(api_client):
    client, _ = api_client
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "new-admin@example.org",
            "full_name": "Unexpected Admin",
            "role": "super_admin",
            "password": "safe-passphrase-2026",
        },
    )
    assert response.status_code == 403

    resident = client.post(
        "/api/v1/auth/register",
        json={
            "email": "new-resident@example.org",
            "full_name": "New Resident",
            "role": "resident",
            "password": "safe-passphrase-2026",
        },
    )
    assert resident.status_code == 201
    assert resident.json()["role"] == "resident"
    assert "hashed_password" not in resident.json()

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "new-resident@example.org", "password": "safe-passphrase-2026"},
    )
    assert login.status_code == 200
    assert login.json()["token_type"] == "bearer"


def test_maternal_checkups_and_vaccinations_are_persisted(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions, role=UserRole.ASHA_WORKER)
    headers = {"Authorization": f"Bearer {account['token']}"}

    checkup = client.post(
        "/api/v1/maternal/checkups",
        headers=headers,
        json={
            "resident_id": account["resident_id"],
            "visit_date": "2026-11-27",
            "follow_up_date": "2026-12-10",
            "high_risk_flags": ["anemia"],
            "hemoglobin": 9.5,
        },
    )
    assert checkup.status_code == 201
    assert checkup.json()["pregnancy_status"] == "pregnant"
    assert checkup.json()["high_risk_flags"] == ["anemia"]
    assert checkup.json()["attended_by"] is not None

    page = client.get(
        "/api/v1/maternal/checkups",
        headers=headers,
        params={"resident_id": account["resident_id"]},
    )
    assert page.status_code == 200
    assert page.json()["total"] == 1
    assert page.json()["items"][0]["id"] == checkup.json()["id"]

    follow_up = client.patch(
        f"/api/v1/maternal/checkups/{checkup.json()['id']}",
        headers=headers,
        json={"follow_up_completed": True},
    )
    assert follow_up.status_code == 200
    assert follow_up.json()["follow_up_completed"] is True

    vaccination = client.post(
        "/api/v1/maternal/vaccinations",
        headers=headers,
        json={
            "resident_id": account["resident_id"],
            "vaccine_name": "Tdap",
            "dose_number": 1,
            "administered_on": "2026-11-27",
            "next_due_date": "2027-01-01",
        },
    )
    assert vaccination.status_code == 201
    vaccinations = client.get(
        "/api/v1/maternal/vaccinations",
        headers=headers,
        params={"resident_id": account["resident_id"]},
    )
    assert vaccinations.status_code == 200
    assert vaccinations.json()["total"] == 1
    assert vaccinations.json()["items"][0]["vaccine_name"] == "Tdap"


def test_maternal_routes_enforce_auth_role_and_village_scope(api_client):
    client, test_sessions = api_client
    staff = create_health_user(test_sessions)
    headers = {"Authorization": f"Bearer {staff['token']}"}

    anonymous = client.get("/api/v1/maternal/checkups")
    assert anonymous.status_code == 401

    db = test_sessions()
    other_village = Village(name=f"Other {uuid.uuid4()}", type=VillageType.RURAL)
    db.add(other_village)
    db.flush()
    other_household = Household(
        village_id=other_village.id,
        household_code=str(uuid.uuid4()),
    )
    db.add(other_household)
    db.flush()
    other_resident = Resident(
        village_id=other_village.id,
        household_id=other_household.id,
        aadhaar_number=str(uuid.uuid4()),
        first_name="Other",
        gender=Gender.FEMALE,
        is_active=True,
    )
    teacher = User(
        email=f"{uuid.uuid4()}@example.org",
        full_name="Teacher",
        role=UserRole.TEACHER,
        village_id=uuid.UUID(staff["village_id"]),
        household_id=uuid.UUID(staff["household_id"]),
        hashed_password=hash_password("safe-passphrase-2026"),
    )
    db.add_all([other_resident, teacher])
    db.commit()
    other_resident_id = str(other_resident.id)
    teacher_token = create_access_token({"sub": teacher.email})
    db.close()

    outside_village = client.post(
        "/api/v1/maternal/checkups",
        headers=headers,
        json={
            "resident_id": other_resident_id,
            "visit_date": "2026-11-27",
        },
    )
    assert outside_village.status_code == 403

    forbidden_role = client.post(
        "/api/v1/maternal/checkups",
        headers={"Authorization": f"Bearer {teacher_token}"},
        json={
            "resident_id": staff["resident_id"],
            "visit_date": "2026-11-27",
        },
    )
    assert forbidden_role.status_code == 403


def test_water_devices_readings_and_contamination_alerts_are_persisted(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions, role=UserRole.HEALTHCARE_WORKER)
    headers = {"Authorization": f"Bearer {account['token']}"}

    anonymous = client.get("/api/v1/water/devices")
    assert anonymous.status_code == 401

    created = client.post(
        "/api/v1/water/devices",
        headers=headers,
        json={
            "device_id": f"water-{uuid.uuid4()}",
            "device_name": "Community well",
            "device_type": "manual test station",
            "location_lat": 28.6,
            "location_lon": 77.2,
        },
    )
    assert created.status_code == 201
    device = created.json()
    assert device["status"] == "unknown"

    reading = client.post(
        "/api/v1/water/readings",
        headers=headers,
        json={
            "device_id": device["id"],
            "parameter": "ph",
            "value": 7.1,
            "unit": "pH",
        },
    )
    assert reading.status_code == 201
    assert reading.json()["parameter"] == "ph"

    history = client.get(
        f"/api/v1/water/devices/{device['id']}/readings",
        headers=headers,
        params={"parameter": "ph"},
    )
    assert history.status_code == 200
    assert history.json()["total"] == 1
    assert history.json()["items"][0]["value"] == 7.1

    updated = client.patch(
        f"/api/v1/water/devices/{device['id']}/status",
        headers=headers,
        json={"status": "contaminated"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "contaminated"

    alerts = client.get("/api/v1/water/alerts", headers=headers)
    assert alerts.status_code == 200
    assert alerts.json()["total"] == 1
    assert alerts.json()["items"][0]["id"] == device["id"]


def test_water_api_rejects_out_of_village_device_access(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions)
    headers = {"Authorization": f"Bearer {account['token']}"}
    device = client.post(
        "/api/v1/water/devices",
        headers=headers,
        json={"device_id": f"water-{uuid.uuid4()}"},
    )
    assert device.status_code == 201

    db = test_sessions()
    other_village = Village(name=f"Other {uuid.uuid4()}", type=VillageType.RURAL)
    db.add(other_village)
    db.flush()
    other_user = User(
        email=f"{uuid.uuid4()}@example.org",
        full_name="Other Health Worker",
        role=UserRole.HEALTHCARE_WORKER,
        village_id=other_village.id,
        hashed_password=hash_password("safe-passphrase-2026"),
    )
    db.add(other_user)
    db.commit()
    token = create_access_token({"sub": other_user.email})
    db.close()

    outside = client.get(
        f"/api/v1/water/devices/{device.json()['id']}/readings",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert outside.status_code == 403


def test_learning_courses_enrollment_assessments_and_progress(api_client):
    client, test_sessions = api_client
    teacher = create_health_user(test_sessions, role=UserRole.TEACHER)
    headers = {"Authorization": f"Bearer {teacher['token']}"}

    course = client.post(
        "/api/v1/education/courses",
        headers=headers,
        json={"title": "Digital literacy", "level": "beginner", "subject": "ICT"},
    )
    assert course.status_code == 201
    course_id = course.json()["id"]

    student = client.post(
        "/api/v1/education/students",
        headers=headers,
        json={
            "enrollment_number": f"ENR-{uuid.uuid4()}",
            "first_name": "Meera",
            "grade_level": "8",
            "course_id": course_id,
        },
    )
    assert student.status_code == 201
    student_id = student.json()["id"]

    assessment = client.post(
        "/api/v1/education/assessments",
        headers=headers,
        json={
            "student_id": student_id,
            "assessment_type": "quiz",
            "total_marks": 20,
            "obtained_marks": 16,
            "feedback": "Good progress",
        },
    )
    assert assessment.status_code == 201
    assert assessment.json()["percentage"] == 80

    progress = client.get(
        f"/api/v1/education/students/{student_id}/progress",
        headers=headers,
    )
    assert progress.status_code == 200
    assert progress.json()["assessment_count"] == 1
    assert progress.json()["average_percentage"] == 80

    recommendation = client.get(
        f"/api/v1/education/students/{student_id}/recommendations",
        headers=headers,
    )
    assert recommendation.status_code == 200
    assert recommendation.json()[0]["basis"] == "existing enrollment and assessment history"

    courses = client.get("/api/v1/education/courses", headers=headers)
    assert courses.status_code == 200
    assert courses.json()["items"][0]["total_students"] == 1
    assert courses.json()["items"][0]["completed_students"] == 0

    completed = client.patch(
        f"/api/v1/education/students/{student_id}/status",
        headers=headers,
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    courses = client.get("/api/v1/education/courses", headers=headers)
    assert courses.status_code == 200
    assert courses.json()["items"][0]["id"] == course_id
    assert courses.json()["items"][0]["completed_students"] == 1


def test_learning_student_records_are_not_available_to_residents(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions, role=UserRole.RESIDENT)
    headers = {"Authorization": f"Bearer {account['token']}"}

    courses = client.get("/api/v1/education/courses", headers=headers)
    assert courses.status_code == 200
    students = client.get("/api/v1/education/students", headers=headers)
    assert students.status_code == 403


def test_sos_incident_lifecycle_and_emergency_contacts(api_client):
    client, test_sessions = api_client
    resident = create_health_user(test_sessions, role=UserRole.RESIDENT)
    resident_headers = {"Authorization": f"Bearer {resident['token']}"}

    contact = client.post(
        "/api/v1/safety/contacts",
        headers=resident_headers,
        json={
            "resident_id": resident["resident_id"],
            "contact_name": "Family contact",
            "contact_phone": "+911234567890",
            "contact_relationship": "sister",
            "is_primary": True,
        },
    )
    assert contact.status_code == 201

    incident = client.post(
        "/api/v1/safety/incidents",
        headers=resident_headers,
        json={
            "resident_id": resident["resident_id"],
            "incident_type": "sos",
            "title": "Help requested",
            "location_lat": 28.6,
            "location_lon": 77.2,
        },
    )
    assert incident.status_code == 201
    assert incident.json()["emergency_contacts_notified"] is False

    responder = User(
        email=f"{uuid.uuid4()}@example.org",
        full_name="Emergency Responder",
        role=UserRole.EMERGENCY_RESPONDER,
        village_id=uuid.UUID(resident["village_id"]),
        hashed_password=hash_password("safe-passphrase-2026"),
    )
    db = test_sessions()
    db.add(responder)
    db.commit()
    responder_email = responder.email
    responder_token = create_access_token({"sub": responder_email})
    db.close()
    responder_headers = {"Authorization": f"Bearer {responder_token}"}

    contacts = client.get(
        f"/api/v1/safety/residents/{resident['resident_id']}/contacts",
        headers=responder_headers,
    )
    assert contacts.status_code == 200
    assert contacts.json()["items"][0]["contact_name"] == "Family contact"

    incident_id = incident.json()["id"]
    acknowledged = client.patch(
        f"/api/v1/safety/incidents/{incident_id}/status",
        headers=responder_headers,
        json={"status": "acknowledged"},
    )
    assert acknowledged.status_code == 200
    assert acknowledged.json()["acknowledged_at"] is not None
    responding = client.patch(
        f"/api/v1/safety/incidents/{incident_id}/status",
        headers=responder_headers,
        json={"status": "responding"},
    )
    assert responding.status_code == 200
    resolved = client.patch(
        f"/api/v1/safety/incidents/{incident_id}/status",
        headers=responder_headers,
        json={"status": "resolved"},
    )
    assert resolved.status_code == 200
    assert resolved.json()["is_active"] is False


def test_safety_routes_restrict_contact_writes_and_incidents_by_household(api_client):
    client, test_sessions = api_client
    teacher = create_health_user(test_sessions, role=UserRole.TEACHER)
    teacher_headers = {"Authorization": f"Bearer {teacher['token']}"}
    denied = client.post(
        "/api/v1/safety/incidents",
        headers=teacher_headers,
        json={
            "resident_id": teacher["resident_id"],
            "title": "Unauthorized",
        },
    )
    assert denied.status_code == 403

    other = create_health_user(test_sessions, role=UserRole.RESIDENT)
    other_headers = {"Authorization": f"Bearer {other['token']}"}
    outside = client.get(
        f"/api/v1/safety/residents/{teacher['resident_id']}/contacts",
        headers=other_headers,
    )
    assert outside.status_code == 403


def test_disaster_alerts_and_shelters_are_scoped_and_persisted(api_client):
    client, test_sessions = api_client
    admin = create_health_user(
        test_sessions,
        role=UserRole.VILLAGE_ADMINISTRATOR,
    )
    headers = {"Authorization": f"Bearer {admin['token']}"}

    alert = client.post(
        "/api/v1/disaster/alerts",
        headers=headers,
        json={
            "alert_type": "flood",
            "severity": "high",
            "title": "River flood warning",
            "affected_area": "East settlement",
            "start_time": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
        },
    )
    assert alert.status_code == 201
    assert alert.json()["alert_type"] == "flood"

    active_alerts = client.get("/api/v1/disaster/alerts", headers=headers)
    assert active_alerts.status_code == 200
    assert active_alerts.json()["total"] == 1

    shelter = client.post(
        "/api/v1/disaster/shelters",
        headers=headers,
        json={
            "name": "Community school shelter",
            "capacity": 40,
            "location_lat": 28.6,
            "location_lon": 77.2,
            "address": "East settlement",
        },
    )
    assert shelter.status_code == 201
    shelter_id = shelter.json()["id"]

    updated = client.patch(
        f"/api/v1/disaster/shelters/{shelter_id}",
        headers=headers,
        json={"current_occupants": 12},
    )
    assert updated.status_code == 200
    assert updated.json()["current_occupants"] == 12

    invalid_capacity = client.patch(
        f"/api/v1/disaster/shelters/{shelter_id}",
        headers=headers,
        json={"capacity": 5},
    )
    assert invalid_capacity.status_code == 422

    resident = create_health_user(test_sessions, role=UserRole.RESIDENT)
    resident_headers = {"Authorization": f"Bearer {resident['token']}"}
    visible_shelters = client.get("/api/v1/disaster/shelters", headers=resident_headers)
    assert visible_shelters.status_code == 200
    forbidden_alert = client.post(
        "/api/v1/disaster/alerts",
        headers=resident_headers,
        json={
            "alert_type": "flood",
            "severity": "high",
            "title": "Unauthorized alert",
            "start_time": (datetime.now(timezone.utc) - timedelta(days=1)).isoformat(),
        },
    )
    assert forbidden_alert.status_code == 403

    deactivated = client.patch(
        f"/api/v1/disaster/alerts/{alert.json()['id']}/deactivate",
        headers=headers,
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False


def test_root_health_and_openapi_contract(api_client):
    client, _ = api_client

    assert client.get("/").status_code == 200
    assert client.get("/health").json()["status"] == "ok"
    openapi = client.get("/api/openapi.json")
    assert openapi.status_code == 200
    assert "/api/v1/health/screening" in openapi.json()["paths"]


def test_authenticated_profile_never_exposes_password_hash(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions)
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {account['token']}"},
    )
    assert response.status_code == 200
    assert response.json()["email"] == account["email"]
    assert "hashed_password" not in response.json()


def test_user_and_village_routes_enforce_authentication_and_scope(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions)
    headers = {"Authorization": f"Bearer {account['token']}"}

    assert client.get("/api/v1/users/").status_code == 401
    assert client.get("/api/v1/users/", headers=headers).status_code == 403
    assert client.get("/api/v1/villages/").status_code == 401

    villages = client.get("/api/v1/villages/", headers=headers)
    assert villages.status_code == 200
    assert [village["id"] for village in villages.json()] == [account["village_id"]]

    denied_create = client.post(
        "/api/v1/villages/",
        headers=headers,
        json={"name": "Unauthorized", "type": "rural"},
    )
    assert denied_create.status_code == 403


def test_super_admin_can_create_villages_and_manage_users(api_client):
    client, test_sessions = api_client
    account = create_health_user(test_sessions, role=UserRole.SUPER_ADMIN)
    headers = {"Authorization": f"Bearer {account['token']}"}

    created = client.post(
        "/api/v1/villages/",
        headers=headers,
        json={
            "name": "New Village",
            "type": "rural",
            "state": "Test State",
            "total_population": 250,
        },
    )
    assert created.status_code == 201
    assert created.json()["name"] == "New Village"

    users = client.get("/api/v1/users/", headers=headers)
    assert users.status_code == 200
    assert len(users.json()) == 1
    assert users.json()[0]["email"] == account["email"]

    updated = client.put(
        f"/api/v1/users/{users.json()[0]['id']}",
        headers=headers,
        json={"full_name": "Updated Administrator"},
    )
    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Updated Administrator"

    deactivated = client.delete(
        f"/api/v1/villages/{created.json()['id']}",
        headers=headers,
    )
    assert deactivated.status_code == 204
    db = test_sessions()
    village = db.query(Village).filter(Village.id == uuid.UUID(created.json()["id"])).first()
    assert village is not None
    assert village.is_active is False
    db.close()


def test_admin_overview_uses_real_counts_and_enforces_village_scope(api_client):
    client, test_sessions = api_client
    village_admin = create_health_user(
        test_sessions,
        role=UserRole.VILLAGE_ADMINISTRATOR,
    )
    village_headers = {
        "Authorization": f"Bearer {village_admin['token']}",
    }

    assert client.get("/api/v1/admin/overview").status_code == 401
    resident = create_health_user(test_sessions, role=UserRole.RESIDENT)
    resident_headers = {"Authorization": f"Bearer {resident['token']}"}
    assert client.get(
        "/api/v1/admin/overview",
        headers=resident_headers,
    ).status_code == 403

    screening = client.post(
        "/api/v1/health/screening",
        headers=village_headers,
        json={
            "resident_id": village_admin["resident_id"],
            "screening_status": "referral",
            "risk_level": "high",
        },
    )
    assert screening.status_code == 201

    village_overview = client.get(
        "/api/v1/admin/overview",
        headers=village_headers,
    )
    assert village_overview.status_code == 200
    scoped_data = village_overview.json()
    assert scoped_data["scope_village_id"] == village_admin["village_id"]
    assert scoped_data["registered_users"] == 1
    assert scoped_data["villages"] == 1
    assert scoped_data["households"] == 1
    assert scoped_data["modules"]["health_screenings"] == 1
    assert scoped_data["modules"]["pending_health_follow_ups"] == 1

    db = test_sessions()
    super_admin = User(
        email=f"{uuid.uuid4()}@example.org",
        full_name="Super Administrator",
        role=UserRole.SUPER_ADMIN,
        hashed_password=hash_password("safe-passphrase-2026"),
        is_verified=True,
    )
    db.add(super_admin)
    db.commit()
    token = create_access_token({"sub": super_admin.email})
    db.close()
    global_overview = client.get(
        "/api/v1/admin/overview",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert global_overview.status_code == 200
    global_data = global_overview.json()
    assert global_data["scope_village_id"] is None
    assert global_data["registered_users"] == 3
    assert global_data["verified_users"] == 1
    assert global_data["villages"] == 2
    assert global_data["modules"]["health_screenings"] == 1


def test_village_admin_user_management_stays_within_village(api_client):
    client, test_sessions = api_client
    village_admin = create_health_user(
        test_sessions,
        role=UserRole.VILLAGE_ADMINISTRATOR,
    )
    headers = {"Authorization": f"Bearer {village_admin['token']}"}

    created = client.post(
        "/api/v1/users/",
        headers=headers,
        json={
            "email": "new-worker@example.org",
            "full_name": "Village Health Worker",
            "password": "safe-passphrase-2026",
            "role": "healthcare_worker",
        },
    )
    assert created.status_code == 201
    assert created.json()["village_id"] == village_admin["village_id"]
    assert "hashed_password" not in created.json()

    audit = client.get("/api/v1/admin/audit-logs", headers=headers)
    assert audit.status_code == 200
    assert audit.json()["total"] == 1
    assert audit.json()["items"][0]["action"] == "account.created"
    assert audit.json()["items"][0]["details"] == {"role": "healthcare_worker"}

    db = test_sessions()
    stored = db.query(User).filter(User.email == "new-worker@example.org").first()
    assert stored is not None
    assert stored.hashed_password != "safe-passphrase-2026"
    other_village = Village(name=f"Other {uuid.uuid4()}", type=VillageType.RURAL)
    db.add(other_village)
    db.commit()
    other_village_id = str(other_village.id)
    db.close()

    forbidden_role = client.post(
        "/api/v1/users/",
        headers=headers,
        json={
            "email": "new-admin@example.org",
            "full_name": "Unauthorized Admin",
            "password": "safe-passphrase-2026",
            "role": "village_administrator",
        },
    )
    assert forbidden_role.status_code == 403

    forbidden_village = client.post(
        "/api/v1/users/",
        headers=headers,
        json={
            "email": "other-village@example.org",
            "full_name": "Outside Worker",
            "password": "safe-passphrase-2026",
            "role": "resident",
            "village_id": other_village_id,
        },
    )
    assert forbidden_village.status_code == 403

    accounts = client.get(
        "/api/v1/users/",
        headers=headers,
        params={"search": "new-worker", "role": "healthcare_worker"},
    )
    assert accounts.status_code == 200
    assert [account["id"] for account in accounts.json()] == [created.json()["id"]]

    elevated = client.put(
        f"/api/v1/users/{created.json()['id']}",
        headers=headers,
        json={"role": "super_admin"},
    )
    assert elevated.status_code == 403


@pytest.mark.parametrize(
    "email,password",
    [("a@example.org", "short"), ("a@example.org", "p" * 73), ("no-at-sign", "long-enough-pass")],
)
def test_registration_rejects_invalid_credentials(api_client, email, password):
    client, _ = api_client
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "T", "role": "resident", "password": password},
    )
    assert response.status_code == 422


def test_database_health_check(api_client):
    client, _ = api_client
    assert client.get("/api/health-check").json()["database"] == "connected"
