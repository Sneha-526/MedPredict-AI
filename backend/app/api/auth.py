from fastapi import APIRouter, HTTPException, status
from app.database import supabase, supabase_admin
from app.models.schemas import RegisterRequest, LoginRequest, TokenResponse
from gotrue.errors import AuthApiError

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse)
async def register(req: RegisterRequest):
    """Register a new user account."""
    try:
        result = supabase.auth.sign_up({
            "email": req.email,
            "password": req.password,
            "options": {
                "data": {
                    "full_name": req.full_name or req.email.split("@")[0],
                    "role": "user",
                }
            }
        })

        if not result.user:
            raise HTTPException(status_code=400, detail="Registration failed")

        session = result.session
        if not session:
            # Auto-login after register (no email verification)
            login_result = supabase.auth.sign_in_with_password({
                "email": req.email,
                "password": req.password,
            })
            session = login_result.session

        profile = supabase_admin.table("profiles").select("*").eq("id", result.user.id).execute()
        user_data = profile.data[0] if profile.data else {"id": result.user.id, "email": req.email, "role": "user"}

        return TokenResponse(
            access_token=session.access_token,
            user=user_data,
        )
    except AuthApiError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest):
    """Login with email and password."""
    try:
        result = supabase.auth.sign_in_with_password({
            "email": req.email,
            "password": req.password,
        })

        if not result.session:
            raise HTTPException(status_code=401, detail="Invalid credentials")

        profile = supabase_admin.table("profiles").select("*").eq("id", result.user.id).execute()
        user_data = profile.data[0] if profile.data else {"id": result.user.id, "email": req.email}

        return TokenResponse(
            access_token=result.session.access_token,
            user=user_data,
        )
    except AuthApiError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/me")
async def get_me(current_user: dict = __import__("fastapi").Depends(
    __import__("app.dependencies", fromlist=["get_current_user"]).get_current_user
)):
    """Get current authenticated user profile."""
    return current_user
