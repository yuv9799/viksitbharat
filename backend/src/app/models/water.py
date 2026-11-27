"""GramSakhi AI - Water Database Models"""

import enum
import uuid

from sqlalchemy import (
    UUID,
    Boolean,
    Column,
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


class WaterQualityStatus(enum.Enum):
    """Water quality status."""
    UNKNOWN = "unknown"
    EXCELLENT = "excellent"
    GOOD = "good"
    FAIR = "fair"
    POOR = "poor"
    CONTAMINATED = "contaminated"


class ParameterType(enum.Enum):
    """Water parameter types."""
    PH = "ph"
    TURBIDITY = "turbidity"
    TDS = "tds"
    TEMPERATURE = "temperature"
    ARSENIC = "arsenic"
    FLUORIDE = "fluoride"
    NITRATE = "nitrate"
    COLIFORM = "coliform"
    E_COLI = "e_coli"


class WaterDevice(Base):
    """Water quality monitoring device model."""

    __tablename__ = "water_devices"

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
    device_id = Column(String(100), nullable=False, unique=True, index=True)
    device_name = Column(String(255), nullable=True)
    device_type = Column(String(100), nullable=True)
    manufacturer = Column(String(255), nullable=True)
    model_number = Column(String(100), nullable=True)
    installation_date = Column(DateTime(timezone=True), nullable=True)
    location_lat = Column(Float, nullable=True, comment="Latitude")
    location_lon = Column(Float, nullable=True, comment="Longitude")
    status = Column(
        SqlEnum(WaterQualityStatus),
        default=WaterQualityStatus.UNKNOWN,
        nullable=False,
    )
    last_reading_at = Column(DateTime(timezone=True), nullable=True)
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
        Index("ix_water_device_village", "village_id"),
        Index("ix_water_device_id", "device_id"),
        Index("ix_water_device_active", "is_active"),
        Index("ix_water_device_location", "location_lat", "location_lon"),
    )

    def to_dict(self) -> dict:
        """Convert water device to dictionary representation."""
        return {
            "id": str(self.id),
            "village_id": str(self.village_id) if self.village_id else None,
            "device_id": self.device_id,
            "device_name": self.device_name,
            "device_type": self.device_type,
            "manufacturer": self.manufacturer,
            "model_number": self.model_number,
            "installation_date": (
                self.installation_date.isoformat()
                if self.installation_date
                else None
            ),
            "location_lat": self.location_lat,
            "location_lon": self.location_lon,
            "status": self.status.value if self.status else None,
            "last_reading_at": (
                self.last_reading_at.isoformat()
                if self.last_reading_at
                else None
            ),
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class WaterReading(Base):
    """Water quality reading model for sensor data."""

    __tablename__ = "water_readings"

    id = Column(
        UUID(True),
        primary_key=True,
        index=True,
        default=lambda: uuid.uuid4(),
    )
    device_id = Column(
        UUID(True),
        ForeignKey("water_devices.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    parameter = Column(SqlEnum(ParameterType), nullable=False)
    value = Column(Float, nullable=False)
    unit = Column(String(50), nullable=True)
    reading_date = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    is_valid = Column(Boolean, default=True, nullable=False)
    notes = Column(Text, nullable=True)

    # Indexes
    __table_args__ = (
        Index("ix_water_readings_device", "device_id"),
        Index("ix_water_readings_parameter", "parameter"),
        Index("ix_water_readings_date", "reading_date"),
        Index("ix_water_readings_valid", "is_valid"),
    )

    def to_dict(self) -> dict:
        """Convert water reading to dictionary representation."""
        return {
            "id": str(self.id),
            "device_id": str(self.device_id) if self.device_id else None,
            "parameter": self.parameter.value if self.parameter else None,
            "value": self.value,
            "unit": self.unit,
            "reading_date": (
                self.reading_date.isoformat() if self.reading_date else None
            ),
            "is_valid": self.is_valid,
            "notes": self.notes,
        }