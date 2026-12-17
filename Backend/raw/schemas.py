from decimal import Decimal
from enum import Enum
from pydantic import BaseModel, EmailStr, Field, ConfigDict, model_validator
from typing import List, Optional
from datetime import datetime
from uuid import uuid4


class TokenData(BaseModel):
    id: Optional[int]= None
    auth_version: Optional[int] = None



class UserCreate(BaseModel):
    username: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @model_validator(mode="after")
    def strong_password(self):
        if not any(char.isupper() for char in self.password) or not any(char.isdigit() for char in self.password):
            raise ValueError("Password must contain an uppercase letter and a number")
        return self

class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)

class CreateGroup(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: Optional[str] = None
    created_by: Optional[int] = None

class PostGroup(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_by: int
    created_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class GetAllGroups(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_by: int
    created_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class GetOneGroup(GetAllGroups):
    pass

class AddMembers(BaseModel):
    group_id : int
    user_id:  int


class CreateInvite(BaseModel):
    email: EmailStr


class AcceptInvite(BaseModel):
    token: str


class InviteOut(BaseModel):
    id: int
    group_id: int
    invited_email: EmailStr
    invited_by: int
    status: str
    created_at: datetime | None = None
    expires_at: datetime
    accepted_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class CreateInviteOut(InviteOut):
    accept_url: str


class PostMembers(BaseModel):
    id: int
    group_id : int
    user_id:  int
    username: Optional[str] = None
    email: Optional[str] = None
    joined_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)


class FriendshipCreate(BaseModel):
    email: EmailStr


class FriendshipOut(BaseModel):
    id: int
    requester_id: int
    addressee_id: int
    status: str
    created_at: datetime | None = None
    responded_at: datetime | None = None
    other_user: UserOut | None = None

    model_config = ConfigDict(from_attributes=True)
        

# class CreateExpense(BaseModel):
#     group_id: int
#     paid_by: int
#     amount:int
#     description: str
#     category:str


class CreateExpenseOne(BaseModel):
    amount:int
    description: str
    category:str

class PostExpense(BaseModel):
    id: int
    group_id: int
    paid_by: int
    amount:int
    description: str
    category:str   
    created_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class PostExpenseOne(BaseModel):
    id:int
    paid_by: int
    amount: int
    description: str
    category:str   
    created_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class SplitType(str, Enum):
    equal = "equal"
    exact = "exact"
    percentage = "percentage"

class SplitInput(BaseModel):
    user_id: int
    value: Optional[Decimal] = None
    # for "equal": value is ignored, can be omitted
    # for "exact": value = amount owed
    # for "percentage": value = percentage (e.g. 30 for 30%)


class CreateExpense(BaseModel):
    group_id: Optional[int] = None
    amount: Decimal = Field(gt=0, decimal_places=2)
    description: Optional[str] = None
    category: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=2000)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    split_type: Optional[SplitType] = SplitType.equal
    splits: Optional[List[SplitInput]] = None  # who is involved, and their value if exact/percentage

    @model_validator(mode="after")
    def validate_split_values(self):
        if self.splits is not None and not self.splits:
            raise ValueError("At least one split participant is required")
        if self.splits:
            for split in self.splits:
                if self.split_type in (SplitType.exact, SplitType.percentage) and split.value is None:
                    raise ValueError(f"A value is required for {self.split_type.value} splits")
                if split.value is not None and split.value < 0:
                    raise ValueError("Split values cannot be negative")
                if self.split_type == SplitType.percentage and split.value is not None and split.value > 100:
                    raise ValueError("Percentages cannot exceed 100")
        return self


class UpdateExpense(BaseModel):
    group_id: Optional[int] = None
    paid_by: Optional[int] = None
    amount: Optional[Decimal] = Field(default=None, gt=0, decimal_places=2)
    description: Optional[str] = None
    category: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=2000)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    split_type: Optional[SplitType] = None
    splits: Optional[List[SplitInput]] = None

    @model_validator(mode="after")
    def validate_split_values(self):
        if self.splits is not None and not self.splits:
            raise ValueError("At least one split participant is required")
        if self.splits:
            for split in self.splits:
                if self.split_type in (SplitType.exact, SplitType.percentage) and split.value is None:
                    raise ValueError(f"A value is required for {self.split_type.value} splits")
                if split.value is not None and split.value < 0:
                    raise ValueError("Split values cannot be negative")
                if self.split_type == SplitType.percentage and split.value is not None and split.value > 100:
                    raise ValueError("Percentages cannot exceed 100")
        return self


class SplitOut(BaseModel):
    user_id: int
    amount_owed: Decimal
    is_settled: bool
    username: Optional[str] = None
    email: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class GetExpenseDetail(BaseModel):
    id: int
    group_id: int | None = None
    paid_by: int
    paid_by_name: Optional[str] = None
    amount: Decimal
    description: str | None = None
    category: str | None = None
    split_type: SplitType = SplitType.equal
    notes: str | None = None
    currency: str = "USD"
    receipt_key: str | None = None
    created_at: datetime
    group_name: Optional[str] = None
    splits: List[SplitOut]

    model_config = ConfigDict(from_attributes=True)


class ExpensePage(BaseModel):
    items: List[GetExpenseDetail]
    page: int
    page_size: int
    total: int

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordResetSubmit(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)

    @model_validator(mode="after")
    def strong_password(self):
        if not any(char.isupper() for char in self.new_password) or not any(char.isdigit() for char in self.new_password):
            raise ValueError("Password must contain an uppercase letter and a number")
        return self

class OTPRequest(BaseModel):
    email: EmailStr

class OTPVerify(BaseModel):
    email: EmailStr
    otp: str    


class BalanceOut(BaseModel):
    from_user: int
    to_user: int
    amount: Decimal
    group_id: int | None = None


class ManualSettlement(BaseModel):
    group_id: Optional[int] = None
    paid_to: int
    amount: Decimal = Field(gt=0, decimal_places=2)
    idempotency_key: str = Field(default_factory=lambda: str(uuid4()), min_length=8, max_length=128)
    expense_id: Optional[int] = None




class PaymentOut(BaseModel):
    id: int
    group_id: Optional[int]
    paid_by: int
    paid_to: int
    amount: Decimal
    provider: Optional[str]
    provider_reference_id: Optional[str]
    status: str
    idempotency_key: Optional[str] = None
    expense_id: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SettlementPage(BaseModel):
    items: List[PaymentOut]
    page: int
    page_size: int
    total: int
