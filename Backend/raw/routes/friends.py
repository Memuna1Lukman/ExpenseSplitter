from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from .. import models, oauth, schemas
from ..database import get_db


router = APIRouter(prefix="/friends", tags=["Friends"])


def _out(row: models.Friendships, current_id: int) -> schemas.FriendshipOut:
    other = row.addressee if row.requester_id == current_id else row.requester
    return schemas.FriendshipOut(
        id=row.id, requester_id=row.requester_id, addressee_id=row.addressee_id,
        status=row.status, created_at=row.created_at, responded_at=row.responded_at,
        other_user=schemas.UserOut.model_validate(other) if other else None,
    )


@router.post("/", response_model=schemas.FriendshipOut, status_code=status.HTTP_201_CREATED)
def request_friend(payload: schemas.FriendshipCreate, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    target = db.query(models.Users).filter(models.Users.email == str(payload.email).lower()).first()
    if not target:
        raise HTTPException(status_code=404, detail="No registered user has that email")
    if target.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot add yourself")
    existing = db.query(models.Friendships).filter(or_(
        (models.Friendships.requester_id == current_user.id) & (models.Friendships.addressee_id == target.id),
        (models.Friendships.requester_id == target.id) & (models.Friendships.addressee_id == current_user.id),
    )).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Friend request already exists with status {existing.status}")
    row = models.Friendships(requester_id=current_user.id, addressee_id=target.id, status="pending")
    db.add(row)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A friendship request already exists") from exc
    db.refresh(row)
    return _out(row, current_user.id)


@router.get("/", response_model=list[schemas.FriendshipOut])
def list_friends(status_filter: str | None = None, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    query = db.query(models.Friendships).filter(or_(
        models.Friendships.requester_id == current_user.id,
        models.Friendships.addressee_id == current_user.id,
    ))
    if status_filter:
        query = query.filter(models.Friendships.status == status_filter)
    return [_out(row, current_user.id) for row in query.order_by(models.Friendships.created_at.desc()).all()]


@router.post("/{id}/accept", response_model=schemas.FriendshipOut)
def accept_friend(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    row = db.query(models.Friendships).filter(models.Friendships.id == id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Friend request not found")
    if row.addressee_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the recipient can accept this request")
    if row.status != "pending":
        raise HTTPException(status_code=400, detail="This request is no longer pending")
    row.status, row.responded_at = "accepted", datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return _out(row, current_user.id)


@router.post("/{id}/decline", response_model=schemas.FriendshipOut)
def decline_friend(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    row = db.query(models.Friendships).filter(models.Friendships.id == id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Friend request not found")
    if row.addressee_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the recipient can decline this request")
    if row.status != "pending":
        raise HTTPException(status_code=400, detail="This request is no longer pending")
    row.status, row.responded_at = "declined", datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return _out(row, current_user.id)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_friend(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    row = db.query(models.Friendships).filter(models.Friendships.id == id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Friend request not found")
    if current_user.id not in (row.requester_id, row.addressee_id):
        raise HTTPException(status_code=403, detail="Not authorized")
    db.delete(row)
    db.commit()
