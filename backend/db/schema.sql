create schema gramsakhi;
set search_path to gramsakhi;
CREATE TYPE disastertype AS ENUM ('FLOOD', 'CYCLONE', 'EARTHQUAKE', 'TSUNAMI', 'LANDSLIDE', 'HEAT_WAVE', 'COLD_WAVE', 'EPIDEMIC');
CREATE TYPE disasterseverity AS ENUM ('LOW', 'MODERATE', 'HIGH', 'SEVERE');
CREATE TYPE courselevel AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT');
CREATE TYPE coursestatus AS ENUM ('ENROLLED', 'IN_PROGRESS', 'COMPLETED', 'DROPPED');
CREATE TYPE assessmenttype AS ENUM ('QUIZ', 'ASSIGNMENT', 'MIDTERM', 'FINAL', 'PRACTICAL');
CREATE TYPE screeningstatus AS ENUM ('PENDING', 'COMPLETED', 'HIGH_RISK', 'REFERRAL', 'ESCALATED');
CREATE TYPE risklevel AS ENUM ('LOW', 'MODERATE', 'HIGH', 'CRITICAL');
CREATE TYPE householdstatus AS ENUM ('ACTIVE', 'INACTIVE', 'MIGRATED', 'DECOMMISSIONED');
CREATE TYPE pregnancystatus AS ENUM ('NOT_PREGNANT', 'PREGNANT', 'DELIVERED', 'MISCARRIED', 'TERMINATED');
CREATE TYPE trimester AS ENUM ('FIRST', 'SECOND', 'THIRD');
CREATE TYPE visittype AS ENUM ('REGISTRATION', 'FIRST_TRIMESTER_CHECK', 'SECOND_TRIMESTER_CHECK', 'THIRD_TRIMESTER_CHECK', 'LAST_MONTH_CHECK', 'DELIVERY_PLAN');
CREATE TYPE gender AS ENUM ('MALE', 'FEMALE', 'TRANSGENDER', 'PREFER_NOT_TO_SAY');
CREATE TYPE maritalstatus AS ENUM ('NEVER_MARRIED', 'MARRIED', 'DIVORCED', 'WIDOWED', 'PREFER_NOT_TO_SAY');
CREATE TYPE incidenttype AS ENUM ('SOS', 'MEDICAL', 'FIRE', 'ACCIDENT', 'CRIME', 'DOMESTIC', 'OTHER');
CREATE TYPE sosstatus AS ENUM ('ACTIVE', 'ACKNOWLEDGED', 'RESPONDING', 'RESOLVED', 'CLOSED');
CREATE TYPE userrole AS ENUM ('RESIDENT', 'HEALTHCARE_WORKER', 'ASHA_WORKER', 'DOCTOR', 'TEACHER', 'EMERGENCY_RESPONDER', 'VILLAGE_ADMINISTRATOR', 'SUPER_ADMIN');
CREATE TYPE villagetype AS ENUM ('RURAL', 'TRIBAL', 'COASTAL', 'MOUNTAIN', 'PERI_URBAN');
CREATE TYPE waterqualitystatus AS ENUM ('UNKNOWN', 'EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'CONTAMINATED');
CREATE TYPE parametertype AS ENUM ('PH', 'TURBIDITY', 'TDS', 'TEMPERATURE', 'ARSENIC', 'FLUORIDE', 'NITRATE', 'COLIFORM', 'E_COLI');
CREATE TABLE villages (
	id UUID NOT NULL, 
	name VARCHAR(255) NOT NULL, 
	type villagetype NOT NULL, 
	state VARCHAR(100), 
	district VARCHAR(100), 
	block VARCHAR(100), 
	panchayat VARCHAR(100), 
	pincode VARCHAR(10), 
	total_population INTEGER, 
	households_count INTEGER, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	location VARCHAR(100), 
	PRIMARY KEY (id)
);
CREATE INDEX ix_villages_name ON villages (name);
CREATE INDEX ix_villages_type ON villages (type);
CREATE INDEX ix_villages_active ON villages (is_active);
CREATE INDEX ix_villages_location ON villages (location);
CREATE INDEX ix_villages_id ON villages (id);
COMMENT ON COLUMN villages.location IS 'WKT POINT format: POINT(lon lat)';
CREATE TABLE disaster_alerts (
	id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	alert_type disastertype NOT NULL, 
	severity disasterseverity NOT NULL, 
	title VARCHAR(255) NOT NULL, 
	description TEXT, 
	affected_area VARCHAR(255), 
	alert_level VARCHAR(100), 
	start_time TIMESTAMP WITH TIME ZONE NOT NULL, 
	end_time TIMESTAMP WITH TIME ZONE, 
	issued_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	expires_at TIMESTAMP WITH TIME ZONE, 
	is_active BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE
);
CREATE INDEX ix_disaster_alerts_expires ON disaster_alerts (expires_at);
CREATE INDEX ix_disaster_alerts_village_id ON disaster_alerts (village_id);
CREATE INDEX ix_disaster_alerts_active ON disaster_alerts (is_active);
CREATE INDEX ix_disaster_alerts_village ON disaster_alerts (village_id);
CREATE INDEX ix_disaster_alerts_type ON disaster_alerts (alert_type);
CREATE INDEX ix_disaster_alerts_severity ON disaster_alerts (severity);
CREATE INDEX ix_disaster_alerts_id ON disaster_alerts (id);
CREATE INDEX ix_disaster_alerts_start ON disaster_alerts (start_time);
COMMENT ON COLUMN disaster_alerts.alert_level IS 'warning, watch, emergency';
CREATE TABLE disaster_shelters (
	id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	name VARCHAR(255) NOT NULL, 
	capacity INTEGER, 
	current_occupants INTEGER, 
	location_lat FLOAT, 
	location_lon FLOAT, 
	address TEXT, 
	facilities TEXT, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE
);
CREATE INDEX ix_disaster_shelters_village ON disaster_shelters (village_id);
CREATE INDEX ix_disaster_shelters_village_id ON disaster_shelters (village_id);
CREATE INDEX ix_disaster_shelters_id ON disaster_shelters (id);
CREATE INDEX ix_disaster_shelters_active ON disaster_shelters (is_active);
CREATE INDEX ix_disaster_shelters_location ON disaster_shelters (location_lat, location_lon);
COMMENT ON COLUMN disaster_shelters.location_lat IS 'Latitude';
COMMENT ON COLUMN disaster_shelters.location_lon IS 'Longitude';
COMMENT ON COLUMN disaster_shelters.facilities IS 'JSON array of facilities';
CREATE TABLE households (
	id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	household_code VARCHAR(50) NOT NULL, 
	head_of_family VARCHAR(255), 
	family_size INTEGER, 
	caste_category VARCHAR(50), 
	economic_status VARCHAR(50), 
	status householdstatus, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE
);
CREATE INDEX ix_households_code ON households (household_code);
CREATE INDEX ix_households_village ON households (village_id);
CREATE UNIQUE INDEX ix_households_household_code ON households (household_code);
CREATE INDEX ix_households_status ON households (status);
CREATE INDEX ix_households_id ON households (id);
CREATE INDEX ix_households_active ON households (is_active);
CREATE INDEX ix_households_village_code ON households (village_id, household_code);
CREATE INDEX ix_households_village_id ON households (village_id);
COMMENT ON COLUMN households.caste_category IS 'SC, ST, OBC, General, etc.';
COMMENT ON COLUMN households.economic_status IS 'Below Poverty Line, Above Poverty Line, etc.';
CREATE TABLE water_devices (
	id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	device_id VARCHAR(100) NOT NULL, 
	device_name VARCHAR(255), 
	device_type VARCHAR(100), 
	manufacturer VARCHAR(255), 
	model_number VARCHAR(100), 
	installation_date TIMESTAMP WITH TIME ZONE, 
	location_lat FLOAT, 
	location_lon FLOAT, 
	status waterqualitystatus NOT NULL, 
	last_reading_at TIMESTAMP WITH TIME ZONE, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE
);
CREATE INDEX ix_water_device_id ON water_devices (device_id);
CREATE INDEX ix_water_device_active ON water_devices (is_active);
CREATE UNIQUE INDEX ix_water_devices_device_id ON water_devices (device_id);
CREATE INDEX ix_water_device_location ON water_devices (location_lat, location_lon);
CREATE INDEX ix_water_devices_id ON water_devices (id);
CREATE INDEX ix_water_devices_village_id ON water_devices (village_id);
CREATE INDEX ix_water_device_village ON water_devices (village_id);
COMMENT ON COLUMN water_devices.location_lat IS 'Latitude';
COMMENT ON COLUMN water_devices.location_lon IS 'Longitude';
CREATE TABLE residents (
	id UUID NOT NULL, 
	household_id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	aadhaar_number VARCHAR(50) NOT NULL, 
	first_name VARCHAR(100) NOT NULL, 
	last_name VARCHAR(100), 
	gender gender NOT NULL, 
	date_of_birth DATE, 
	age INTEGER, 
	marital_status maritalstatus, 
	occupation VARCHAR(255), 
	education_level VARCHAR(50), 
	blood_group VARCHAR(5), 
	phone_number VARCHAR(20), 
	emergency_contact_name VARCHAR(255), 
	emergency_contact_phone VARCHAR(20), 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(household_id) REFERENCES households (id) ON DELETE CASCADE, 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE
);
CREATE INDEX ix_residents_id ON residents (id);
CREATE INDEX ix_residents_active ON residents (is_active);
CREATE INDEX ix_residents_household_id ON residents (household_id);
CREATE UNIQUE INDEX ix_residents_aadhaar_number ON residents (aadhaar_number);
CREATE INDEX ix_residents_gender ON residents (gender);
CREATE INDEX ix_residents_village ON residents (village_id);
CREATE INDEX ix_residents_household ON residents (household_id);
CREATE UNIQUE INDEX ix_residents_aadhaar ON residents (aadhaar_number);
CREATE INDEX ix_residents_dob ON residents (date_of_birth);
CREATE INDEX ix_residents_village_id ON residents (village_id);
COMMENT ON COLUMN residents.education_level IS 'literacy, primary, secondary, higher_secondary, graduate, etc.';
CREATE TABLE users (
	id UUID NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	full_name VARCHAR(255) NOT NULL, 
	role userrole NOT NULL, 
	phone_number VARCHAR(20), 
	village_id UUID, 
	household_id UUID, 
	is_active BOOLEAN NOT NULL, 
	is_verified BOOLEAN NOT NULL, 
	hashed_password VARCHAR(255) NOT NULL, 
	last_login TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE SET NULL, 
	FOREIGN KEY(household_id) REFERENCES households (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX idx_users_email ON users (email);
CREATE INDEX ix_users_household_id ON users (household_id);
CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_active ON users (is_active);
CREATE INDEX ix_users_village_id ON users (village_id);
CREATE INDEX idx_users_created ON users (created_at);
CREATE INDEX ix_users_id ON users (id);
CREATE UNIQUE INDEX ix_users_email ON users (email);
CREATE TABLE water_readings (
	id UUID NOT NULL, 
	device_id UUID NOT NULL, 
	parameter parametertype NOT NULL, 
	value FLOAT NOT NULL, 
	unit VARCHAR(50), 
	reading_date TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	is_valid BOOLEAN NOT NULL, 
	notes TEXT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(device_id) REFERENCES water_devices (id) ON DELETE CASCADE
);
CREATE INDEX ix_water_readings_device ON water_readings (device_id);
CREATE INDEX ix_water_readings_device_id ON water_readings (device_id);
CREATE INDEX ix_water_readings_id ON water_readings (id);
CREATE INDEX ix_water_readings_parameter ON water_readings (parameter);
CREATE INDEX ix_water_readings_date ON water_readings (reading_date);
CREATE INDEX ix_water_readings_valid ON water_readings (is_valid);
CREATE TABLE audit_logs (
	id UUID NOT NULL, 
	actor_user_id UUID, 
	village_id UUID, 
	action VARCHAR(100) NOT NULL, 
	resource_type VARCHAR(100) NOT NULL, 
	resource_id VARCHAR(100), 
	result VARCHAR(20) NOT NULL, 
	details JSON NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(actor_user_id) REFERENCES users (id) ON DELETE SET NULL, 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE SET NULL
);
CREATE INDEX ix_audit_logs_village_id ON audit_logs (village_id);
CREATE INDEX ix_audit_logs_resource_type ON audit_logs (resource_type);
CREATE INDEX ix_audit_log_created ON audit_logs (created_at);
CREATE INDEX ix_audit_logs_actor_user_id ON audit_logs (actor_user_id);
CREATE INDEX ix_audit_logs_action ON audit_logs (action);
CREATE INDEX ix_audit_log_village_created ON audit_logs (village_id, created_at);
CREATE TABLE courses (
	id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	title VARCHAR(255) NOT NULL, 
	description TEXT, 
	level courselevel, 
	subject VARCHAR(100), 
	teacher_id UUID, 
	total_students INTEGER, 
	completed_students INTEGER, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE, 
	FOREIGN KEY(teacher_id) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX ix_courses_level ON courses (level);
CREATE INDEX ix_courses_id ON courses (id);
CREATE INDEX ix_courses_subject ON courses (subject);
CREATE INDEX ix_courses_active ON courses (is_active);
CREATE INDEX ix_courses_village_id ON courses (village_id);
CREATE INDEX ix_courses_village ON courses (village_id);
CREATE TABLE health_records (
	id UUID NOT NULL, 
	resident_id UUID NOT NULL, 
	screening_status screeningstatus NOT NULL, 
	risk_level risklevel NOT NULL, 
	temperature FLOAT, 
	blood_pressure_systolic INTEGER, 
	blood_pressure_diastolic INTEGER, 
	heart_rate INTEGER, 
	oxygen_saturation FLOAT, 
	weight FLOAT, 
	height FLOAT, 
	bmi FLOAT, 
	symptoms_reported TEXT, 
	diagnosis_notes TEXT, 
	prescribed_medications TEXT, 
	referred_to VARCHAR(255), 
	referred_on TIMESTAMP WITH TIME ZONE, 
	screened_by UUID, 
	screened_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	reviewed_by UUID, 
	reviewed_at TIMESTAMP WITH TIME ZONE, 
	is_active BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(resident_id) REFERENCES residents (id) ON DELETE CASCADE, 
	FOREIGN KEY(screened_by) REFERENCES users (id) ON DELETE SET NULL, 
	FOREIGN KEY(reviewed_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX ix_health_records_active ON health_records (is_active);
CREATE INDEX ix_health_records_resident_id ON health_records (resident_id);
CREATE INDEX ix_health_records_resident ON health_records (resident_id);
CREATE INDEX ix_health_records_status ON health_records (screening_status);
CREATE INDEX ix_health_records_risk ON health_records (risk_level);
CREATE INDEX ix_health_records_screened_at ON health_records (screened_at);
CREATE INDEX ix_health_records_id ON health_records (id);
COMMENT ON COLUMN health_records.oxygen_saturation IS 'SpO2 %%';
CREATE TABLE maternal_checkups (
	id UUID NOT NULL, 
	resident_id UUID NOT NULL, 
	pregnancy_status pregnancystatus NOT NULL, 
	current_trimester trimester NOT NULL, 
	last_menstrual_period DATE, 
	estimated_date_of_delivery DATE, 
	visit_type visittype, 
	visit_date DATE NOT NULL, 
	gestational_age_weeks INTEGER, 
	weight_mother FLOAT, 
	weight_change FLOAT, 
	blood_pressure_systolic INTEGER, 
	blood_pressure_diastolic INTEGER, 
	urine_protein VARCHAR(50), 
	hemoglobin FLOAT, 
	blood_group VARCHAR(5), 
	tetanus_toxoid BOOLEAN NOT NULL, 
	iron_folic_acid_supplements INTEGER, 
	calcium_supplements INTEGER, 
	high_risk_flags VARCHAR(255), 
	high_risk_flag_details TEXT, 
	referred_to VARCHAR(255), 
	referred_on TIMESTAMP WITH TIME ZONE, 
	follow_up_date DATE, 
	follow_up_completed BOOLEAN NOT NULL, 
	attended_by UUID, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(resident_id) REFERENCES residents (id), 
	FOREIGN KEY(attended_by) REFERENCES users (id)
);
CREATE INDEX ix_maternal_checkups_id ON maternal_checkups (id);
CREATE INDEX ix_maternal_status ON maternal_checkups (pregnancy_status);
CREATE INDEX ix_maternal_resident ON maternal_checkups (resident_id);
CREATE INDEX ix_maternal_visit_date ON maternal_checkups (visit_date);
CREATE INDEX ix_maternal_checkups_resident_id ON maternal_checkups (resident_id);
CREATE TABLE vaccination_records (
	id UUID NOT NULL, 
	resident_id UUID NOT NULL, 
	vaccine_name VARCHAR(255) NOT NULL, 
	batch_number VARCHAR(100), 
	dose_number INTEGER, 
	administered_on DATE NOT NULL, 
	administered_by UUID, 
	next_due_date DATE, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(resident_id) REFERENCES residents (id), 
	FOREIGN KEY(administered_by) REFERENCES users (id)
);
CREATE INDEX ix_vaccination_records_resident_id ON vaccination_records (resident_id);
CREATE INDEX ix_vaccination_records_id ON vaccination_records (id);
CREATE INDEX ix_vaccinations_resident ON vaccination_records (resident_id);
CREATE INDEX ix_vaccinations_name ON vaccination_records (vaccine_name);
CREATE INDEX ix_vaccinations_due ON vaccination_records (next_due_date);
CREATE TABLE sos_incidents (
	id UUID NOT NULL, 
	resident_id UUID NOT NULL, 
	incident_type incidenttype NOT NULL, 
	status sosstatus NOT NULL, 
	title VARCHAR(255) NOT NULL, 
	description TEXT, 
	location_lat FLOAT, 
	location_lon FLOAT, 
	reported_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	acknowledged_at TIMESTAMP WITH TIME ZONE, 
	resolved_at TIMESTAMP WITH TIME ZONE, 
	closed_at TIMESTAMP WITH TIME ZONE, 
	acknowledged_by UUID, 
	resolved_by UUID, 
	closed_by UUID, 
	emergency_contacts_notified BOOLEAN NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(resident_id) REFERENCES residents (id) ON DELETE CASCADE, 
	FOREIGN KEY(acknowledged_by) REFERENCES users (id) ON DELETE SET NULL, 
	FOREIGN KEY(resolved_by) REFERENCES users (id) ON DELETE SET NULL, 
	FOREIGN KEY(closed_by) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX ix_sos_incidents_status ON sos_incidents (status);
CREATE INDEX ix_sos_incidents_resident ON sos_incidents (resident_id);
CREATE INDEX ix_sos_incidents_type ON sos_incidents (incident_type);
CREATE INDEX ix_sos_incidents_reported ON sos_incidents (reported_at);
CREATE INDEX ix_sos_incidents_active ON sos_incidents (is_active);
CREATE INDEX ix_sos_incidents_id ON sos_incidents (id);
CREATE INDEX ix_sos_incidents_resident_id ON sos_incidents (resident_id);
COMMENT ON COLUMN sos_incidents.location_lat IS 'Latitude';
COMMENT ON COLUMN sos_incidents.location_lon IS 'Longitude';
CREATE TABLE emergency_contacts (
	id UUID NOT NULL, 
	resident_id UUID NOT NULL, 
	contact_name VARCHAR(255) NOT NULL, 
	contact_phone VARCHAR(20) NOT NULL, 
	contact_relationship VARCHAR(100), 
	is_primary BOOLEAN NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(resident_id) REFERENCES residents (id) ON DELETE CASCADE
);
CREATE INDEX ix_emergency_contacts_id ON emergency_contacts (id);
CREATE INDEX ix_emergency_contacts_resident ON emergency_contacts (resident_id);
CREATE INDEX ix_emergency_contacts_resident_id ON emergency_contacts (resident_id);
CREATE INDEX ix_emergency_contacts_primary ON emergency_contacts (is_primary);
CREATE INDEX ix_emergency_contacts_active ON emergency_contacts (is_active);
COMMENT ON COLUMN emergency_contacts.contact_relationship IS 'father, mother, spouse, neighbor, etc.';
CREATE TABLE students (
	id UUID NOT NULL, 
	village_id UUID NOT NULL, 
	household_id UUID, 
	enrollment_number VARCHAR(50) NOT NULL, 
	first_name VARCHAR(100) NOT NULL, 
	last_name VARCHAR(100), 
	date_of_birth DATE, 
	gender VARCHAR(50), 
	grade_level VARCHAR(50), 
	course_id UUID, 
	status coursestatus, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(village_id) REFERENCES villages (id) ON DELETE CASCADE, 
	FOREIGN KEY(household_id) REFERENCES households (id) ON DELETE SET NULL, 
	FOREIGN KEY(course_id) REFERENCES courses (id) ON DELETE SET NULL
);
CREATE INDEX ix_students_active ON students (is_active);
CREATE UNIQUE INDEX ix_students_enrollment_number ON students (enrollment_number);
CREATE INDEX ix_students_village ON students (village_id);
CREATE INDEX ix_students_household_id ON students (household_id);
CREATE INDEX ix_students_enrollment ON students (enrollment_number);
CREATE INDEX ix_students_village_id ON students (village_id);
CREATE INDEX ix_students_id ON students (id);
CREATE INDEX ix_students_course ON students (course_id);
CREATE INDEX ix_students_course_id ON students (course_id);
CREATE INDEX ix_students_status ON students (status);
CREATE TABLE assessments (
	id UUID NOT NULL, 
	student_id UUID NOT NULL, 
	course_id UUID, 
	assessment_type assessmenttype NOT NULL, 
	total_marks INTEGER NOT NULL, 
	obtained_marks INTEGER, 
	percentage FLOAT, 
	assessment_date TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	feedback TEXT, 
	PRIMARY KEY (id), 
	FOREIGN KEY(student_id) REFERENCES students (id) ON DELETE CASCADE, 
	FOREIGN KEY(course_id) REFERENCES courses (id) ON DELETE SET NULL
);
CREATE INDEX ix_assessments_course_id ON assessments (course_id);
CREATE INDEX ix_assessments_id ON assessments (id);
CREATE INDEX ix_assessments_student ON assessments (student_id);
CREATE INDEX ix_assessments_course ON assessments (course_id);
CREATE INDEX ix_assessments_student_id ON assessments (student_id);
CREATE INDEX ix_assessments_date ON assessments (assessment_date);
CREATE INDEX ix_assessments_type ON assessments (assessment_type);
CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL PRIMARY KEY);
INSERT INTO alembic_version VALUES ('e42b5c8d7a10');
