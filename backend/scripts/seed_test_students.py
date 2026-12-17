"""Idempotent seed script for Phase 1 demo & Playwright test student accounts."""

import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from core.campus import DEFAULT_CAMPUS_ID, extract_email_domain  # noqa: E402
from core.config import settings  # noqa: E402
from core.supabase_admin import get_supabase_admin  # noqa: E402

DEFAULT_PASSWORD = os.getenv("TEST_STUDENT_PASSWORD", "MysteryDemoPass123!")

TEST_STUDENTS = [
    {
        "email": os.getenv("TEST_STUDENT_A_EMAIL", "student.a@campus.ac.in"),
        "display_name": "Student A (Host)",
        "campus_id": DEFAULT_CAMPUS_ID,
    },
    {
        "email": os.getenv("TEST_STUDENT_B_EMAIL", "student.b@campus.ac.in"),
        "display_name": "Student B (Squad Mate)",
        "campus_id": DEFAULT_CAMPUS_ID,
    },
]


def _find_auth_user_id_by_email(admin_client: object, email: str) -> str | None:
    """Look up an existing Supabase Auth user ID by email across paginated results."""
    page = 1
    per_page = 100
    target = email.lower()
    while True:
        users = admin_client.auth.admin.list_users(page=page, per_page=per_page)
        if not users:
            return None
        for user in users:
            if (getattr(user, "email", "") or "").lower() == target:
                return str(user.id)
        if len(users) < per_page:
            return None
        page += 1


def seed_students() -> None:
    """Create or update verified demo student accounts in Auth and student_profiles."""
    if not settings.is_supabase_configured:
        raise RuntimeError(
            "Supabase is not configured in backend/.env. Cannot seed test students."
        )

    admin = get_supabase_admin()

    for student in TEST_STUDENTS:
        email = student["email"].strip().lower()
        display_name = student["display_name"]
        campus_id = student["campus_id"]
        domain = extract_email_domain(email)

        user_id = _find_auth_user_id_by_email(admin, email)
        if user_id is None:
            created = admin.auth.admin.create_user(
                {
                    "email": email,
                    "password": DEFAULT_PASSWORD,
                    "email_confirm": True,
                    "user_metadata": {
                        "display_name": display_name,
                        "campus_id": campus_id,
                    },
                }
            )
            user_id = str(created.user.id)
            print(f"[created] auth user {email} ({user_id})")
        else:
            admin.auth.admin.update_user_by_id(
                user_id,
                {
                    "password": DEFAULT_PASSWORD,
                    "email_confirm": True,
                    "user_metadata": {
                        "display_name": display_name,
                        "campus_id": campus_id,
                    },
                },
            )
            print(f"[updated] auth user {email} ({user_id})")

        admin.table("student_profiles").upsert(
            {
                "id": user_id,
                "email": email,
                "display_name": display_name,
                "college_domain": domain,
                "campus_id": campus_id,
                "is_verified": True,
                "monthly_rerolls_remaining": 1,
            },
            on_conflict="id",
        ).execute()
        print(f"[synced] student_profiles {email} (is_verified=True)")


if __name__ == "__main__":
    seed_students()
