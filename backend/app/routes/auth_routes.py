from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import User, AuditLog
from backend.app.schemas import LoginRequest, TokenResponse, UserResponse
from backend.app.auth import verify_password, create_access_token, get_current_user, hash_password

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/login", response_model=TokenResponse)
def login(creds: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == creds.username).first()
    if not user or not verify_password(creds.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user account"
        )

    token = create_access_token({
        "sub": user.username,
        "role": user.role,
        "user_id": user.id
    })

    # Log login action
    db.add(AuditLog(
        user_id=user.id,
        action="USER_LOGIN",
        entity_type="User",
        entity_id=str(user.id),
        reason=f"User {user.username} logged in with role {user.role}"
    ))
    db.commit()

    return TokenResponse(
        access_token=token,
        user_id=user.id,
        username=user.username,
        role=user.role,
        full_name=user.full_name
    )

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse(
        id=current_user.id,
        username=current_user.username,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        department=current_user.department,
        is_active=current_user.is_active
    )

@router.post("/switch-demo-role")
def switch_demo_role(role: str, db: Session = Depends(get_db)):
    """
    Demo helper: switches the active user token to the demo account corresponding to the requested role.
    Allowed roles: Administrator, ProductionManager, Operator
    """
    role_map = {
        "Administrator": "admin",
        "ProductionManager": "manager",
        "Operator": "operator"
    }
    username = role_map.get(role, "admin")
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="Demo account not found")

    token = create_access_token({
        "sub": user.username,
        "role": user.role,
        "user_id": user.id
    })
    return {
        "access_token": token,
        "user_id": user.id,
        "username": user.username,
        "role": user.role,
        "full_name": user.full_name
    }

