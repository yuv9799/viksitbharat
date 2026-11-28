"""GramSakhi AI - Village Schemas"""

from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field, field_validator


class VillageType:
    """Village type constants."""
    RURAL = "rural"
    TRIBAL = "tribal"
    COASTAL = "coastal"
    MOUNTAIN = "mountain"
    PERI_URBAN = "peri_urban"


class VillageBase(BaseModel):
    """Base village schema."""
    name: str = Field(..., description="Village name")
    type: str = Field(..., description="Village type")
    state: Optional[str] = Field(None, description="State name")
    district: Optional[str] = Field(None, description="District name")
    block: Optional[str] = Field(None, description="Block name")
    panchayat: Optional[str] = Field(None, description="Panchayat name")
    pincode: Optional[str] = Field(None, description="Postal code")
    total_population: int = Field(0, description="Total population")

    @field_validator("total_population", mode="before")
    @classmethod
    def missing_population_is_zero(cls, value):
        # The column is nullable, so rows created outside the API may hold NULL.
        return 0 if value is None else value


class VillageCreate(VillageBase):
    """Schema for creating a new village."""
    pass


class Village(VillageBase):
    """Village schema as stored in database."""
    id: UUID
    is_active: bool = Field(True, description="Whether the village is active")
    location: Optional[str] = Field(None, description="WKT POINT format")

    class Config:
        from_attributes = True


class VillageResponse(Village):
    """Schema for village response API."""
    pass