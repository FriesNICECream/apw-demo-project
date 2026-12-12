from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, SecretStr, StringConstraints

Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=64,
        pattern=r"^[^\x00-\x1f\x7f]+$",
    ),
]


class Credentials(BaseModel):
    username: Username
    password: SecretStr = Field(min_length=1, max_length=1024)


class PublicUser(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    username: str


class ErrorResponse(BaseModel):
    code: str
    message: str
