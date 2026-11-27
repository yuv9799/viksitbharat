# GramSakhi AI API status

The API is rooted at `/api/v1`. The Health Guardian paths below are implemented
and covered by the backend tests. They use SQLAlchemy persistence; no sample or
fallback records are returned when the database is empty or unavailable.

## Authentication

| Method | Path | Access | Contract |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public; resident role only | JSON: `email`, `full_name`, `role: "resident"`, `password`; optional `phone_number` |
| POST | `/auth/login` | Public | JSON: `email`, `password`; returns a bearer token and public user profile |
| GET | `/auth/me` | Bearer token | Returns the authenticated public profile; never returns the password hash |

Tokens expire according to `ACCESS_TOKEN_EXPIRE_MINUTES` (30 minutes by default).
There is no server-side token revocation endpoint yet; logout clears the browser
session token.

## AI Health Guardian

All health and resident routes require `Authorization: Bearer <token>`.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/residents/?skip=0&limit=20&search=&village_id=` | Health staff in their village; residents in their household; super admins | Paginated resident profiles. Aadhaar numbers are excluded. |
| GET | `/residents/{resident_id}` | Same profile scope | One resident profile |
| POST | `/health/screening` | Healthcare worker, ASHA worker, doctor, village administrator, super administrator | Persists staff-entered vitals, status and clinician-selected risk |
| GET | `/health/screenings?resident_id=&skip=0&limit=20` | Health staff in their village; residents in their household | Paginated screening history |
| GET | `/health/screening/{resident_id}` | Same record scope | Latest screening, or 404 |
| GET | `/health/village/{village_id}` | Health staff assigned to that village; super administrator | Screening records for the village |
| GET | `/health/village/{village_id}/stats` | Same village scope | Resident, screening, high-risk and pending/referral counts |

`POST /health/screening` accepts `resident_id`, `screening_status`, `risk_level`,
and optional `temperature`, blood pressure, heart rate, oxygen saturation,
weight, height, symptoms, clinical notes and referral destination. BMI is
calculated only when both height and weight are supplied. The application does
not generate diagnoses, risk predictions or clinical recommendations.

## Mother & Child Care

Maternal-care endpoints require a bearer token. Health staff can read records
within their village; residents can read records only for members of their
household. Creating maternal visits or vaccination records and updating
follow-up status is restricted to healthcare workers, ASHA workers, doctors,
village administrators and super administrators. Super administrators may
access all villages.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/maternal/checkups?resident_id=&skip=0&limit=20` | Authorized village staff or residents in their household | Paginated visit history |
| POST | `/maternal/checkups` | Maternal-care staff roles | Creates a visit, records attendee and appointment data |
| PATCH | `/maternal/checkups/{checkup_id}` | Maternal-care staff roles in the resident's village | Updates follow-up date/completion |
| GET | `/maternal/vaccinations?resident_id=&skip=0&limit=20` | Authorized village staff or residents in their household | Paginated vaccination history |
| POST | `/maternal/vaccinations` | Maternal-care staff roles | Creates a vaccination record and records administering staff |

These workflows use the `maternal_checkups` and `vaccination_records` tables.
The fields represent manually recorded visits and immunizations; there is no
automated pregnancy-risk prediction or appointment notification service.

## JalRakshak water monitoring

Water endpoints require bearer authentication. Residents can read devices and
alerts in their village; healthcare workers, ASHA workers, doctors, village
administrators and super administrators can also register devices, enter
readings and update a device's staff-recorded quality status. Super
administrators can supply a village ID when registering a device.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/water/devices?skip=0&limit=20` | Authorized village readers | Paginated device list |
| POST | `/water/devices` | Water staff roles | Registers a device with initial status `unknown` |
| GET | `/water/devices/{device_id}/readings?parameter=&skip=0&limit=20` | Authorized village readers | Paginated historical readings |
| POST | `/water/readings` | Water staff roles | Persists a manually entered parameter value |
| PATCH | `/water/devices/{device_id}/status` | Water staff roles | Updates the explicit staff-entered water-quality status |
| GET | `/water/alerts?skip=0&limit=20` | Authorized village readers | Devices explicitly marked poor or contaminated |

Supported reading parameters include pH, TDS, turbidity, temperature, arsenic,
fluoride, nitrate and coliform indicators. No IoT broker, sensor telemetry,
automated contamination threshold or AI forecast is connected; readings,
statuses and alerts are manually recorded.

## Digital Learning Hub

Course and student endpoints require a bearer token. Students/assessment
records are restricted to teachers and village/super administrators in their
village; residents can browse active courses only. Students are not linked to
user accounts yet, so student-specific self-service access is not available.
Assessment summaries and next-step suggestions are computed from persisted
records and enrollment status; they are not AI-generated recommendations.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/education/courses?skip=0&limit=20` | Residents and education staff in scope | Paginated active courses |
| POST | `/education/courses` | Teachers and village/super administrators | Creates a course |
| PATCH | `/education/courses/{course_id}` | Course owner teacher or village/super administrator | Updates course fields/status |
| GET | `/education/students?course_id=&search=&skip=0&limit=20` | Teachers and village/super administrators | Paginated student records |
| POST | `/education/students` | Teachers and village/super administrators | Registers a student and optional course enrollment |
| PATCH | `/education/students/{student_id}/status` | Teachers and village/super administrators | Updates enrollment status |
| GET | `/education/assessments?student_id=&course_id=&skip=0&limit=20` | Teachers and village/super administrators | Paginated assessment history |
| POST | `/education/assessments` | Teachers and village/super administrators | Saves marks and calculates percentage |
| GET | `/education/students/{student_id}/progress` | Teachers and village/super administrators | Assessment count and mean percentage |
| GET | `/education/students/{student_id}/recommendations` | Teachers and village/super administrators | Record-based next-step suggestions |

## NariSuraksha

Residents can manage contacts and raise incidents for residents in their
household. Emergency responders and village/super administrators can review
village incidents and update status using the enforced transition sequence
`active → acknowledged → responding → resolved → closed`. Healthcare staff can
read scoped emergency contacts. SOS records do not trigger SMS, phone calls or
external emergency dispatch; `emergency_contacts_notified` remains false.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/safety/incidents?active_only=true&skip=0&limit=20` | Household resident or village responders/admins | Paginated incident queue/history |
| POST | `/safety/incidents` | Resident in household; responder/village/super administrator in village | Creates an active incident |
| PATCH | `/safety/incidents/{incident_id}/status` | Responder/village/super administrator in village | Advances incident status |
| GET | `/safety/residents/{resident_id}/contacts?skip=0&limit=20` | Household resident or authorized village staff | Paginated emergency contacts |
| POST | `/safety/contacts` | Household resident | Adds a contact |
| PATCH | `/safety/contacts/{contact_id}` | Household resident | Updates contact details |
| DELETE | `/safety/contacts/{contact_id}` | Household resident | Deactivates a contact |

## DisasterShield

Alerts and shelter locations are manually maintained. Residents and assigned
village users may read records; emergency responders, village administrators
and super administrators may issue/deactivate alerts or update shelter data.
Coordinates are stored when entered and linked to OpenStreetMap in the UI;
there is no integrated map-tile service, government alert feed or notification
delivery integration.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/disaster/alerts?active_only=true&skip=0&limit=20` | Authenticated village readers | Paginated active alerts |
| POST | `/disaster/alerts` | Responder/village/super administrator | Publishes a manual alert |
| PATCH | `/disaster/alerts/{alert_id}/deactivate` | Responder/village/super administrator | Deactivates an alert |
| GET | `/disaster/shelters?active_only=true&skip=0&limit=20` | Authenticated village readers | Paginated shelter directory |
| POST | `/disaster/shelters` | Responder/village/super administrator | Adds a shelter |
| PATCH | `/disaster/shelters/{shelter_id}` | Responder/village/super administrator | Updates shelter location/capacity/occupancy |

## User and village administration

Village administrators can manage non-administrator accounts only in their
assigned village and can assign non-administrative roles. Super administrators
can manage accounts and villages globally. Account deactivation retains
historical service records. Village list/detail reads return only the assigned
village to non-super-admin users; village create/update/deactivation operations
are super-admin-only. Audit logs record successful account and village
administration changes, not failed requests or service-module operations.
Verification decisions, report generation and API request telemetry are not
implemented.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/users/?skip=0&limit=50&search=&role=&is_active=&is_verified=` | Village/super administrator, scoped by village | Filtered account list |
| POST | `/users/` | Village/super administrator | Creates an account with a hashed password |
| GET | `/users/{user_id}` | Village/super administrator, scoped by village | User profile without password data |
| PUT | `/users/{user_id}` | Village/super administrator, scoped by village | Updates account profile, role, status and assignment |
| DELETE | `/users/{user_id}` | Village/super administrator, scoped by village | Deactivates account; retains history |
| GET | `/admin/overview` | Village/super administrator | Scoped user, village, household and module record counts |
| GET | `/admin/audit-logs?action=&resource_type=&result=&actor_user_id=&start=&end=&skip=0&limit=50` | Village/super administrator, scoped by village | Filtered account/village administration history |
| GET | `/villages/?skip=0&limit=100` | Authenticated user, restricted to assigned village unless super administrator | Village list |
| GET | `/villages/{village_id}` | Authenticated user, restricted to assigned village unless super administrator | Village details |
| POST | `/villages` | Super administrator | Creates a village |
| PUT | `/villages/{village_id}` | Super administrator | Updates a village |
| DELETE | `/villages/{village_id}` | Super administrator | Deactivates a village and retains historical records |

## Module availability

| Module | Backend status in this increment |
| --- | --- |
| AI Health Guardian | Resident profiles, screening history, recording and village metrics implemented |
| Mother & Child Care | Scoped maternal visits, follow-up tracking and vaccination records implemented and connected to the web workspace |
| JalRakshak | Scoped device registry, manual pH/TDS/turbidity and other readings, reading history, and staff-entered status alerts implemented; no live sensor integration |
| Digital Learning Hub | Scoped courses, student enrollment, assessments, learning progress and record-based suggestions implemented |
| NariSuraksha | Scoped emergency contacts, SOS activation and responder incident lifecycle implemented; no dispatch or SMS integration |
| DisasterShield AI | Scoped manual alerts and shelter directory/capacity implemented; no live alert feed, map-tile or notification service |

The application must not describe simulated, AI-generated or sensor-derived
content as live data. Module APIs, role policies and migrations are implemented
for the six core services above. The admin overview, user/village management
and scoped audit history are implemented. Verification review, reports and API
request telemetry remain outstanding, as do the explicitly noted live
integrations.

## Database and local run

The Alembic revisions create village, household, user, resident, health-record,
maternal-checkup, vaccination-record, water-device, water-reading, course,
student, assessment, SOS-incident, emergency-contact, disaster-alert,
disaster-shelter and administrative audit tables. Apply them from the
repository root with:

```powershell
$env:DATABASE_URL = "postgresql+psycopg2://gramsakhi:password@localhost:5432/gramsakhi"
python -m alembic -c alembic.ini upgrade head
```

For frontend development, install root dependencies and run `npm run dev`. Set
`NEXT_PUBLIC_API_URL` to the API base URL if it differs from
`http://localhost:8000/api/v1`. Set `CORS_ORIGINS` and `ALLOWED_HOSTS` to the
deployment's explicit frontend origin and API host before production use.
