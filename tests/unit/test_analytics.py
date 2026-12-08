from backend.app.services.analytics import analyze_workspace

EMPLOYEE_1 = "00000000-0000-0000-0000-000000000001"
EMPLOYEE_2 = "00000000-0000-0000-0000-000000000002"
INTERVIEW_1 = "10000000-0000-0000-0000-000000000001"
INTERVIEW_2 = "10000000-0000-0000-0000-000000000002"
SERVICE_ID = "20000000-0000-0000-0000-000000000001"
FREE_PLAN = "30000000-0000-0000-0000-000000000001"
PAID_PLAN = "30000000-0000-0000-0000-000000000002"


def test_decision_metrics_exclude_drafts_and_keep_personal_funding_separate() -> None:
    snapshot = {
        "employees": [
            {"id": EMPLOYEE_1, "department_id": None},
            {"id": EMPLOYEE_2, "department_id": None},
        ],
        "interviews": [
            {
                "id": INTERVIEW_1,
                "employee_id": EMPLOYEE_1,
                "status": "completed",
                "completed_at": "2026-12-01T10:00:00Z",
            },
            {"id": INTERVIEW_2, "employee_id": EMPLOYEE_2, "status": "draft", "completed_at": None},
        ],
        "interview_ai_services": [
            {
                "id": "40000000-0000-0000-0000-000000000001",
                "interview_id": INTERVIEW_1,
                "service_id": SERVICE_ID,
                "usage_type": "work_only",
                "future_need_status": "needed",
                "current_plan_status": "selected_plan",
                "current_plan_id": FREE_PLAN,
                "current_plan_payer": None,
                "company_funding_request": None,
                "requested_plan_status": "selected_plan",
                "requested_plan_id": PAID_PLAN,
            },
            {
                "id": "40000000-0000-0000-0000-000000000002",
                "interview_id": INTERVIEW_2,
                "service_id": SERVICE_ID,
                "usage_type": "work_only",
                "future_need_status": "needed",
                "current_plan_status": "selected_plan",
                "current_plan_id": FREE_PLAN,
                "current_plan_payer": None,
                "company_funding_request": None,
                "requested_plan_status": "selected_plan",
                "requested_plan_id": PAID_PLAN,
            },
        ],
        "services": [{"id": SERVICE_ID, "name_fa": "چت‌جی‌پی‌تی"}],
        "plans": [
            {
                "id": FREE_PLAN,
                "service_id": SERVICE_ID,
                "name_fa": "رایگان",
                "plan_type": "free",
                "comparison_group": "consumer",
                "tier_rank": 0,
            },
            {
                "id": PAID_PLAN,
                "service_id": SERVICE_ID,
                "name_fa": "پلاس",
                "plan_type": "paid",
                "comparison_group": "consumer",
                "tier_rank": 1,
                "price_amount": None,
                "currency": None,
                "billing_period": None,
            },
        ],
    }

    report = analyze_workspace(snapshot)

    assert report["kpis"]["unique_employees"] == 2
    assert report["kpis"]["completed_interviews"] == 1
    assert report["kpis"]["current_users"] == 1
    assert report["kpis"]["future_need_services"] == 1
    assert report["kpis"]["paid_applicants"] == 1
    assert report["kpis"]["purchase_or_upgrade_requests"] == 1
    assert report["kpis"]["paid_applicant_percent"] == 100
    assert report["purchase_requirements"][0]["price_amount"] is None
    assert report["purchase_requirements"][0]["estimated_monthly"] is None


def test_filters_apply_to_people_and_unanswered_results_are_not_assumed_free() -> None:
    snapshot = {
        "employees": [{"id": EMPLOYEE_1, "department_id": None}],
        "interviews": [{"id": INTERVIEW_1, "employee_id": EMPLOYEE_1, "status": "completed"}],
        "interview_ai_services": [],
    }
    report = analyze_workspace(snapshot, {"service_id": SERVICE_ID})
    assert report["kpis"]["unique_employees"] == 0
    assert report["kpis"]["paid_applicant_percent"] is None


def test_personal_subscription_transfer_is_not_a_new_purchase_or_upgrade() -> None:
    snapshot = {
        "employees": [{"id": EMPLOYEE_1, "department_id": None}],
        "interviews": [{"id": INTERVIEW_1, "employee_id": EMPLOYEE_1, "status": "completed"}],
        "interview_ai_services": [
            {
                "id": "40000000-0000-0000-0000-000000000003",
                "interview_id": INTERVIEW_1,
                "service_id": SERVICE_ID,
                "usage_type": "work_only",
                "future_need_status": "needed",
                "current_plan_status": "selected_plan",
                "current_plan_id": PAID_PLAN,
                "current_plan_payer": "employee",
                "company_funding_request": "requested",
                "requested_plan_status": "selected_plan",
                "requested_plan_id": PAID_PLAN,
            }
        ],
        "plans": [
            {
                "id": PAID_PLAN,
                "service_id": SERVICE_ID,
                "name_fa": "پلاس",
                "plan_type": "paid",
            }
        ],
    }

    report = analyze_workspace(snapshot)

    assert report["kpis"]["personal_subscriptions_needing_company_funding"] == 1
    assert report["kpis"]["purchase_or_upgrade_requests"] == 0
    assert report["kpis"]["paid_applicants"] == 1
    assert report["purchase_requirements"] == []


def test_cost_estimates_count_only_new_and_upgrade_requests() -> None:
    employee_ids = [str(EMPLOYEE_1), str(EMPLOYEE_2), "00000000-0000-0000-0000-000000000003"]
    interview_ids = [str(INTERVIEW_1), str(INTERVIEW_2), "10000000-0000-0000-0000-000000000003"]
    first_paid = "30000000-0000-0000-0000-000000000003"
    upgraded = "30000000-0000-0000-0000-000000000004"
    snapshot = {
        "employees": [{"id": employee_id, "department_id": None} for employee_id in employee_ids],
        "interviews": [
            {"id": interview_id, "employee_id": employee_id, "status": "completed"}
            for employee_id, interview_id in zip(employee_ids, interview_ids, strict=True)
        ],
        "interview_ai_services": [
            {
                "id": f"40000000-0000-0000-0000-00000000000{index + 1}",
                "interview_id": interview_ids[index],
                "service_id": SERVICE_ID,
                "usage_type": "work_only",
                "future_need_status": "needed",
                "current_plan_id": current_id,
                "current_plan_status": "selected_plan",
                "current_plan_payer": payer,
                "company_funding_request": funding,
                "requested_plan_id": target_id,
                "requested_plan_status": "selected_plan",
            }
            for index, (current_id, target_id, payer, funding) in enumerate(
                [
                    (FREE_PLAN, first_paid, None, None),
                    (first_paid, upgraded, "company", None),
                    (first_paid, first_paid, "employee", "requested"),
                ]
            )
        ],
        "plans": [
            {
                "id": FREE_PLAN,
                "service_id": SERVICE_ID,
                "name_fa": "رایگان",
                "plan_type": "free",
                "comparison_group": "consumer",
                "tier_rank": 0,
            },
            {
                "id": first_paid,
                "service_id": SERVICE_ID,
                "name_fa": "پایه پولی",
                "plan_type": "paid",
                "comparison_group": "consumer",
                "tier_rank": 1,
                "price_amount": 10,
                "currency": "USD",
                "billing_period": "monthly",
            },
            {
                "id": upgraded,
                "service_id": SERVICE_ID,
                "name_fa": "پیشرفته",
                "plan_type": "paid",
                "comparison_group": "consumer",
                "tier_rank": 2,
                "price_amount": 20,
                "currency": "USD",
                "billing_period": "monthly",
            },
        ],
    }

    report = analyze_workspace(snapshot)

    assert report["kpis"]["purchase_or_upgrade_requests"] == 2
    estimates = {item["plan_id"]: item for item in report["purchase_requirements"]}
    assert estimates[first_paid]["applicants"] == 1
    assert estimates[first_paid]["new_purchase_requests"] == 1
    assert estimates[first_paid]["estimated_monthly"] == 10
    assert estimates[upgraded]["upgrade_requests"] == 1
    assert estimates[upgraded]["estimated_monthly"] == 20
    assert len(estimates) == 2
    assert sum(item["estimated_monthly"] for item in estimates.values()) == 30
    assert sum(item["estimated_annual"] for item in estimates.values()) == 360


def test_skipped_usage_is_neither_a_current_user_nor_confirmed_non_user() -> None:
    snapshot = {
        "employees": [{"id": EMPLOYEE_1}],
        "interviews": [{"id": INTERVIEW_1, "employee_id": EMPLOYEE_1, "status": "completed"}],
        "interview_ai_services": [{"id": "answer-optional", "interview_id": INTERVIEW_1,
                                    "service_id": SERVICE_ID, "usage_type": None}],
    }
    report = analyze_workspace(snapshot)
    assert report["kpis"]["current_users"] == 0
    assert report["kpis"]["non_user_employees"] == 0
    assert report["kpis"]["future_need_services"] == 0
    assert report["kpis"]["purchase_or_upgrade_requests"] == 0
