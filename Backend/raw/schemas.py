from decimal import Decimal
from enum import Enum
from pydantic import BaseModel,EmailStr, Field, model_validator
from typing import List, Optional
from datetime import datetime


class TokenData(BaseModel):
    id: Optional[int]= None



class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr

    class Config:
        from_attributes = True  # lets Pydantic read from the ORM object    

class CreateGroup(BaseModel):
    name: str
    description: Optional[str] = None
    created_by: Optional[int] = None

class PostGroup(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_by: int
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True  # lets Pydantic read from the ORM object 

class GetAllGroups(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    created_by: int
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True  # lets Pydantic read from the ORM object          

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

    class Config:
        from_attributes = True


class CreateInviteOut(InviteOut):
    accept_url: str


class PostMembers(BaseModel):
    id: int
    group_id : int
    user_id:  int
    username: Optional[str] = None
    email: Optional[str] = None
    joined_at: Optional[datetime] = None
    class Config:
        from_attributes = True  # lets Pydantic read from the ORM object
        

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
    class Config:
        from_attributes = True  # lets Pydantic read from the ORM object

class PostExpenseOne(BaseModel):
    id:int
    paid_by: int
    amount: int
    description: str
    category:str   
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True  # lets Pydantic read from the ORM object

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

class SplitOut(BaseModel):
    user_id: int
    amount_owed: Decimal
    is_settled: bool
    username: Optional[str] = None
    email: Optional[str] = None

    class Config:
        from_attributes = True

class GetExpenseDetail(BaseModel):
    id: int
    group_id: int | None = None
    paid_by: int
    paid_by_name: Optional[str] = None
    amount: Decimal
    description: str | None = None
    category: str | None = None
    created_at: datetime
    group_name: Optional[str] = None
    splits: List[SplitOut]

    class Config:
        from_attributes = True

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordResetSubmit(BaseModel):
    token: str
    new_password: str

class OTPRequest(BaseModel):
    email: EmailStr

class OTPVerify(BaseModel):
    email: EmailStr
    otp: str    


class BalanceOut(BaseModel):
    from_user: int
    to_user: int
    amount: Decimal


class InitiateMomoPayment(BaseModel):
    group_id: Optional[int] = None
    paid_to: int
    amount: Decimal
    phone_number: str   # the payer's MoMo number (use a MTN test number for now)
    note: Optional[str] = None
    idempotency_key: Optional[str] = Field(default=None, min_length=8, max_length=128)


class ManualSettlement(BaseModel):
    group_id: Optional[int] = None
    paid_to: int
    amount: Decimal = Field(gt=0, decimal_places=2)
    idempotency_key: Optional[str] = Field(default=None, min_length=8, max_length=128)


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
    created_at: datetime

    class Config:
        from_attributes = True
