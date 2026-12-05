from inspect import unwrap

import backend
from models import Profile


def test_name_and_id_history_are_not_public():
    paths = {route.path for route in backend.app.routes}
    assert "/plans" not in paths
    assert "/plans/{plan_id}" not in paths


def test_plan_generation_does_not_store_profiles(monkeypatch):
    def unexpected_storage(*_args):
        raise AssertionError("Plan generation attempted to persist a profile")

    import plan_store

    monkeypatch.setattr(plan_store, "save_plan", unexpected_storage)
    monkeypatch.setattr(backend, "save_plan", unexpected_storage, raising=False)
    monkeypatch.setattr(backend, "generate_ai_plan", lambda _profile: None)

    profile = Profile(**{
        "name": "Sample", "age": 28, "sex": "male", "height_cm": 178, "weight_kg": 74,
        "goal": "maintain", "diet": "indian vegetarian", "activity": "medium",
    })
    daily = unwrap(backend.generate_plan_endpoint)(request=None, profile=profile)
    weekly = unwrap(backend.generate_weekly_plan_endpoint)(request=None, profile=profile)
    assert len(daily["meals"]) == 4
    assert len(weekly["days"]) == 7
    assert "id" not in daily
    assert "id" not in weekly
