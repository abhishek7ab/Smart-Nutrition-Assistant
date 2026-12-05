# backend.py
"""
Smart Nutrition Assistant API - Main Application Server
"""

import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
try:
    import slowapi  # pyrefly: ignore [missing-import]
    import slowapi.util  # pyrefly: ignore [missing-import]
    import slowapi.errors  # pyrefly: ignore [missing-import]
    limiter = slowapi.Limiter(key_func=slowapi.util.get_remote_address, default_limits=["200/minute"])
    RateLimitExceeded = slowapi.errors.RateLimitExceeded
    _rate_limit_exceeded_handler = slowapi._rate_limit_exceeded_handler
    HAS_SLOWAPI = True
except Exception:
    HAS_SLOWAPI = False
    class _NoOpLimiter:
        def limit(self, *args, **kwargs):
            def decorator(func):
                return func
            return decorator
    limiter = _NoOpLimiter()
    RateLimitExceeded = Exception
    _rate_limit_exceeded_handler = None

from pydantic import BaseModel
from models import Profile, SwapRequest
from nutrition_engine import (
    generate_single_day_plan,
    generate_weekly_plan,
    generate_meal_swap
)
from ai_service import generate_ai_plan, generate_ai_chat

app = FastAPI(
    title="Smart Nutrition Assistant API",
    description="Personalized Meal Planner, Macro Calculator, and Nutrition Engine",
    version="2.2.0"
)
if HAS_SLOWAPI and _rate_limit_exceeded_handler is not None:
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

_raw_origins = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [o.strip() for o in _raw_origins.split(",")] if _raw_origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "message": "Smart Nutrition Assistant backend is running",
        "version": "2.2.0",
        "features": ["1-Day Plan", "7-Day Weekly Plan", "Meal Swaps", "Recipe Instructions", "Hydration Targets", "Allergy Fail-Closed"]
    }


@app.get("/health")
@limiter.limit("120/minute")
def health(request: Request):
    return {"status": "ok"}


@app.post("/generate_plan")
@limiter.limit("20/minute")
def generate_plan_endpoint(request: Request, profile: Profile):
    try:
        plan = generate_ai_plan(profile)
        if not plan:
            plan = generate_single_day_plan(profile)
        return plan
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate plan: {str(e)}")


@app.post("/generate_weekly_plan")
@limiter.limit("10/minute")
def generate_weekly_plan_endpoint(request: Request, profile: Profile):
    try:
        return generate_weekly_plan(profile)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate weekly plan: {str(e)}")


@app.post("/swap_meal")
@limiter.limit("30/minute")
def swap_meal_endpoint(request: Request, req: SwapRequest):
    try:
        return generate_meal_swap(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to swap meal: {str(e)}")


class ChatRequest(BaseModel):
    message: str
    profile: Profile


@app.post("/ai_chat")
@limiter.limit("30/minute")
def ai_chat_endpoint(request: Request, body: ChatRequest):
    try:
        reply = generate_ai_chat(body.message, body.profile)
        return {"reply": reply}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate advice: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend:app", host="0.0.0.0", port=8000, reload=True)
