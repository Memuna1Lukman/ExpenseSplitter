from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from .. import models, utils, schemas, oauth
from ..database import get_db
from sqlalchemy.exc import IntegrityError


router = APIRouter(
    tags=["Users"],
    prefix="/users"
)


@router.post("/", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED)
def create_users(user: schemas.UserCreate, db: Session = Depends(get_db)):
    new_user = user.model_dump()  # make the user a dict
    new_user["password"] = utils.get_password_hash(new_user["password"])
    new_user_obj = models.Users(**new_user)
    try:
        db.add(new_user_obj)
        db.commit()
        db.refresh(new_user_obj)
    except IntegrityError:  # if user already exists
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User already exists"
        )
    return new_user_obj


@router.get("/me", response_model=schemas.UserOut)
def get_me(current_user: models.Users = Depends(oauth.get_current_user)):
    return current_user


@router.get("/", response_model=List[schemas.UserOut])
def get_all_users(
    db: Session = Depends(get_db),
    current_user: models.Users = Depends(oauth.get_current_user)
):
    group_ids = [row[0] for row in db.query(models.GroupMembers.group_id).filter(
        models.GroupMembers.user_id == current_user.id
    ).all()]
    user_ids = set()
    if group_ids:
        user_ids.update(row[0] for row in db.query(models.GroupMembers.user_id).filter(
            models.GroupMembers.group_id.in_(group_ids)
        ).all())
    friend_rows = db.query(models.Friendships).filter(
        models.Friendships.status == "accepted",
        or_(models.Friendships.requester_id == current_user.id, models.Friendships.addressee_id == current_user.id),
    ).all()
    user_ids.update(row.addressee_id if row.requester_id == current_user.id else row.requester_id for row in friend_rows)
    user_ids.discard(current_user.id)
    return db.query(models.Users).filter(models.Users.id.in_(user_ids)).order_by(models.Users.username).all()
