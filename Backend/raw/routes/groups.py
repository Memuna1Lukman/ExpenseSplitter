from fastapi import APIRouter,Depends,HTTPException,status
from .. import models, schemas, oauth
from ..database import get_db
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List
from ..split_expense import get_group_balances, get_personal_balances, simplify_balances


router = APIRouter(
    tags=["Groups"],
    prefix="/groups"
)


@router.post("/",response_model=schemas.PostGroup,status_code=status.HTTP_201_CREATED)
def create_group(group:schemas.CreateGroup,db:Session = Depends(get_db),current_user:models.Users = Depends(oauth.get_current_user)):
    new_group = group.model_dump()
    new_group.pop("created_by", None)
    # check whether the person is a user
    check_users = db.query(models.Users).filter(models.Users.id == current_user.id).first()
    if not check_users:
        raise HTTPException(
            status_code= status.HTTP_401_UNAUTHORIZED,
            detail="Not authorized"
        )
    new_group_created = models.Groups(**new_group,created_by=current_user.id)
    db.add(new_group_created)
    db.commit()
    db.refresh(new_group_created)

    # creator should usually be a member of their own group
    db.add(models.GroupMembers(group_id=new_group_created.id, user_id=current_user.id))
    db.commit()
    return new_group_created



@router.get("/",response_model=List[schemas.GetAllGroups])
def get_all_groups(db:Session = Depends(get_db),current_user:models.Users = Depends(oauth.get_current_user)):
    
    # if the person is logged in then,
    check_group = db.query(models.Groups).join(models.GroupMembers,models.GroupMembers.group_id == models.Groups.id).filter(models.GroupMembers.user_id == current_user.id).all()
    return check_group


@router.get("/balances/all", response_model=List[schemas.BalanceOut])
def get_all_balances(db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    group_ids = [row[0] for row in db.query(models.GroupMembers.group_id).filter(
        models.GroupMembers.user_id == current_user.id
    ).all()]
    scoped_transfers = []
    direct_transfers = simplify_balances(get_personal_balances(current_user.id, db))
    scoped_transfers.extend({**transfer, "group_id": None} for transfer in direct_transfers)
    for group_id in group_ids:
        group_transfers = simplify_balances(get_group_balances(group_id, db))
        scoped_transfers.extend({**transfer, "group_id": group_id} for transfer in group_transfers)
    return [
        transfer for transfer in scoped_transfers
        if current_user.id in (transfer["from_user"], transfer["to_user"])
    ]


# get group by id
@router.get("/{id}",response_model = schemas.GetOneGroup)
def get_group_id(id:int,db:Session = Depends(get_db),current_user:models.Users = Depends(oauth.get_current_user)):
   
    
    # check whether the id exist
    check_id = db.query(models.Groups).filter(models.Groups.id == id).first()
    if not check_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found"
        )
    is_member = db.query(models.GroupMembers).filter(
        models.GroupMembers.group_id == id,
        models.GroupMembers.user_id == current_user.id
    ).first()
    if not is_member:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a member of this group")
    
    
    return check_id

# patch the group why not put
@router.patch("/{id}",response_model=schemas.PostGroup)
def update_groups(id:int,group:schemas.CreateGroup,db:Session = Depends(get_db),current_user:models.Users = Depends(oauth.get_current_user)):
    # check whether the id exist
    query_id = db.query(models.Groups).filter(models.Groups.id == id)
    check_id = query_id.first()
    if not check_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found"
    )
    if check_id.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,detail = f"You have no groups created")
    query_id.update(group.model_dump(exclude_unset=True, exclude={"created_by"}),synchronize_session=False)
    db.commit()
    db.refresh(check_id)
    return check_id

# delete or remove  a group
@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def del_group(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    groups = db.query(models.Groups).filter(models.Groups.id == id).first()
    if not groups:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Group not found")
    if groups.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the creator can delete this group")
    db.delete(groups)
    db.commit()
    return



# addding members to the memebers table

@router.post("/{id}/members",response_model=schemas.PostMembers,status_code=status.HTTP_201_CREATED)
def create_members(id:int,member:schemas.AddMembers,db:Session = Depends(get_db),current_user:models.Users = Depends(oauth.get_current_user)):
    member_dict = member.model_dump()
    # does the group exist()
    group = db.query(models.Groups).filter(models.Groups.id == id).first()
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found"
       ) 

    # is the current user allowed to add members? (must be a member themselves)
    query_mgroup = db.query(models.GroupMembers).filter(
        models.GroupMembers.group_id == id,
        models.GroupMembers.user_id == current_user.id
    ).first()
    if not query_mgroup:
        raise HTTPException(
            status_code = status.HTTP_403_FORBIDDEN,
            detail="do not have an account"
        )
    # does the user being added actually exist?
    targeted_member = db.query(models.Users).filter(models.Users.id == member_dict["user_id"]).first()
    if not targeted_member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found"
        )
    # is the user alreaddy in the group
    existing = db.query(models.GroupMembers).filter(
        models.GroupMembers.group_id == id,
        models.GroupMembers.user_id == member_dict["user_id"]
    ).first() 
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Already in the group")
    add_members = models.GroupMembers(group_id=id, user_id=member_dict["user_id"])
    db.add(add_members)
    db.commit()
    db.refresh(add_members)
    return add_members



@router.get("/{id}/members", response_model=List[schemas.PostMembers]) # list all members in a group
def get_all_memebers(id:int,db:Session = Depends(get_db),current_user:models.Users = Depends(oauth.get_current_user)):
    if not _is_member(id, current_user.id, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a member of this group")
    query_group = db.query(models.GroupMembers).filter(models.GroupMembers.group_id == id).all()
    results = []
    for m in query_group:
        u = db.query(models.Users).filter(models.Users.id == m.user_id).first()
        results.append(schemas.PostMembers(
            id=m.id,
            group_id=m.group_id,
            user_id=m.user_id,
            username=u.username if u else None,
            email=u.email if u else None,
            joined_at=m.joined_at
        ))
    return results


def _is_member(group_id: int, user_id: int, db: Session) -> bool:
    return db.query(models.GroupMembers.id).filter(
        models.GroupMembers.group_id == group_id,
        models.GroupMembers.user_id == user_id,
    ).first() is not None


def _ensure_no_open_member_obligations(group_id: int, user_id: int, db: Session):
    """Do not remove a member while the group still owes or is owed money.

    The balance ledger includes both unsettled splits and completed payments.
    Checking it here keeps removal/leave behavior consistent with the balances
    and settlement endpoints, even when a payment has not marked an individual
    split as settled.
    """
    net = get_group_balances(group_id, db)
    counterparties = {other for debtor, creditor in net if user_id in (debtor, creditor) for other in (debtor, creditor) if other != user_id}
    has_open_balance = any(
        net.get((user_id, other), 0) - net.get((other, user_id), 0) != 0
        for other in counterparties
    )
    if has_open_balance:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Settle or reassign this member's open group expenses before removing them",
        )


# delete or remove a member


@router.delete("/{id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(id: int, user_id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    group = db.query(models.Groups).filter(models.Groups.id == id).first()
    if not group:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Group not found"
        )
    # allow: the group creator removing anyone, OR a user removing themselves
    if current_user.id != group.created_by and current_user.id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to remove this member")
    if user_id == group.created_by:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The group owner cannot remove themselves")
    membership = db.query(models.GroupMembers).filter(
        models.GroupMembers.group_id == id,
        models.GroupMembers.user_id == user_id
    ).first()
    if not membership:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User is not a member of this group")
    _ensure_no_open_member_obligations(id, user_id, db)
    db.delete(membership)
    db.commit()
    return 


@router.post("/{id}/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave_group(id: int, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    group = db.query(models.Groups).filter(models.Groups.id == id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    if group.created_by == current_user.id:
        raise HTTPException(status_code=400, detail="The group owner must transfer ownership before leaving")
    membership = db.query(models.GroupMembers).filter(models.GroupMembers.group_id == id, models.GroupMembers.user_id == current_user.id).first()
    if not membership:
        raise HTTPException(status_code=404, detail="You are not a member of this group")
    _ensure_no_open_member_obligations(id, current_user.id, db)
    db.delete(membership)
    db.commit()

    
@router.get("/{id}/balances",response_model=List[schemas.BalanceOut])
def get_group_balances_endpoint(
    id: int,
    db: Session = Depends(get_db),
    current_user: models.Users = Depends(oauth.get_current_user)
):
    # does group exist?
    group = db.query(models.Groups).filter(models.Groups.id == id).first()
    if not group:
        raise  HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not Found"
        )
    is_member = db.query(models.GroupMembers).filter(
        models.GroupMembers.group_id == id,
        models.GroupMembers.user_id == current_user.id
    ).first()
    if not is_member:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a member")
    net = get_group_balances(id, db)
    simplified = simplify_balances(net)
    return simplified
