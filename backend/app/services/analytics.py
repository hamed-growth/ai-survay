from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date
from typing import Any

USAGE_LABELS = {
    "work_only": "کاملاً کاری",
    "mostly_work": "بیشتر کاری",
    "equal_work_personal": "به یک اندازه کاری و شخصی",
    "mostly_personal": "بیشتر شخصی",
    "personal_only": "کاملاً شخصی",
    "not_using": "هنوز استفاده نمی‌کند",
}


def _label(row: dict[str, Any] | None, key: str = "name_fa") -> str:
    if not row:
        return "نامشخص"
    return str(row.get(key) or row.get("name_en") or row.get("name") or "نامشخص")


def _as_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(value[:10])
    except ValueError:
        return None


def _decision(answer: dict[str, Any], plans: dict[str, dict[str, Any]]) -> str:
    target_id = answer.get("requested_plan_id")
    target = plans.get(target_id) if target_id else None
    if answer.get("future_need_status") == "not_needed":
        return "no_need"
    if answer.get("requested_plan_status") == "free_sufficient":
        return "free_sufficient"
    if answer.get("requested_plan_status") != "selected_plan" or not target:
        return "unknown"
    if target.get("plan_type") == "free":
        return "free_sufficient"
    current_id = answer.get("current_plan_id")
    current = plans.get(current_id) if current_id else None
    if current_id == target_id:
        return "keep"
    if current and current.get("plan_type") in {"paid", "organization", "education"}:
        same_tier_family = current.get("comparison_group") == target.get("comparison_group")
        if (
            same_tier_family
            and target.get("tier_rank") is not None
            and current.get("tier_rank") is not None
        ):
            if target["tier_rank"] > current["tier_rank"]:
                return "upgrade"
            return "keep"
    return "new_purchase"


def analyze_workspace(
    snapshot: dict[str, list[dict[str, Any]]],
    filters: dict[str, Any] | None = None,
) -> dict[str, Any]:
    filters = filters or {}
    by_id = {
        key: {str(row["id"]): row for row in snapshot.get(key, []) if row.get("id") is not None}
        for key in ("services", "plans", "features", "purposes", "departments", "job_titles")
    }
    interviews = {str(row["employee_id"]): row for row in snapshot.get("interviews", [])}
    answers_by_interview: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in snapshot.get("interview_ai_services", []):
        answers_by_interview[str(row["interview_id"])].append(dict(row))
    features_by_answer: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in snapshot.get("interview_service_features", []):
        features_by_answer[str(row["interview_service_id"])].append(row)
    purposes_by_answer: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in snapshot.get("interview_service_purposes", []):
        purposes_by_answer[str(row["interview_service_id"])].append(row)

    selected_people: list[dict[str, Any]] = []
    from_date, to_date = _as_date(filters.get("date_from")), _as_date(filters.get("date_to"))
    for employee in snapshot.get("employees", []):
        interview = interviews.get(str(employee["id"]))
        if filters.get("department_id") and str(employee.get("department_id")) != str(
            filters["department_id"]
        ):
            continue
        if filters.get("job_title_id") and str(employee.get("job_title_id")) != str(
            filters["job_title_id"]
        ):
            continue
        if filters.get("status") in {"draft", "completed"} and (
            not interview or interview.get("status") != filters["status"]
        ):
            continue
        interview_date = _as_date(
            (interview or {}).get("updated_at") or (interview or {}).get("created_at")
        )
        if from_date and (not interview_date or interview_date < from_date):
            continue
        if to_date and (not interview_date or interview_date > to_date):
            continue
        answers = answers_by_interview.get(str((interview or {}).get("id")), [])
        if filters.get("service_id"):
            answers = [a for a in answers if str(a.get("service_id")) == str(filters["service_id"])]
        if filters.get("usage_type"):
            answers = [a for a in answers if a.get("usage_type") == filters["usage_type"]]
        if filters.get("current_plan_id"):
            answers = [
                a
                for a in answers
                if str(a.get("current_plan_id")) == str(filters["current_plan_id"])
            ]
        if filters.get("requested_plan_id"):
            answers = [
                a
                for a in answers
                if str(a.get("requested_plan_id")) == str(filters["requested_plan_id"])
            ]
        if (
            any(
                filters.get(key)
                for key in ("service_id", "usage_type", "current_plan_id", "requested_plan_id")
            )
            and not answers
        ):
            continue
        enriched = []
        for answer in answers:
            answer_id = str(answer["id"])
            enriched.append(
                {
                    **answer,
                    "service": by_id["services"].get(str(answer.get("service_id")), {}),
                    "current_plan": by_id["plans"].get(str(answer.get("current_plan_id")), {}),
                    "requested_plan": by_id["plans"].get(str(answer.get("requested_plan_id")), {}),
                    "features": [
                        {**item, "feature": by_id["features"].get(str(item.get("feature_id")), {})}
                        for item in features_by_answer.get(answer_id, [])
                    ],
                    "purposes": [
                        {**item, "purpose": by_id["purposes"].get(str(item.get("purpose_id")), {})}
                        for item in purposes_by_answer.get(answer_id, [])
                    ],
                }
            )
        selected_people.append(
            {
                "employee": employee,
                "interview": interview,
                "answers": enriched,
            }
        )

    all_complete = [
        row
        for row in selected_people
        if row["interview"] and row["interview"]["status"] == "completed"
    ]
    decision_answers = [answer for person in all_complete for answer in person["answers"]]
    plans = by_id["plans"]
    usage_counts: Counter[str] = Counter()
    current_plan_counts: Counter[str] = Counter()
    current_plan_type_counts: Counter[str] = Counter()
    requested_plan_counts: Counter[str] = Counter()
    service_users: dict[str, set[str]] = defaultdict(set)
    service_names: dict[str, str] = {}
    department_needs: dict[tuple[str, str], set[str]] = defaultdict(set)
    purpose_users: dict[str, set[str]] = defaultdict(set)
    purpose_names: dict[str, str] = {}
    feature_users: dict[tuple[str, str], set[str]] = defaultdict(set)
    feature_names: dict[tuple[str, str], str] = {}
    decisions: Counter[str] = Counter()
    plan_new: Counter[str] = Counter()
    plan_upgrade: Counter[str] = Counter()
    personal_transfer = 0
    current_users: set[str] = set()
    non_user_employees: set[str] = set()
    surveyed_departments: set[str] = set()
    future_need_employees: set[str] = set()
    paid_applicants: set[str] = set()
    by_day: Counter[str] = Counter()

    for person in all_complete:
        employee_id = str(person["employee"]["id"])
        department_id = person["employee"].get("department_id")
        if department_id:
            surveyed_departments.add(str(department_id))
        interview = person["interview"]
        completed_day = str(interview.get("completed_at") or interview.get("updated_at") or "")[:10]
        if completed_day:
            by_day[completed_day] += 1
        used_any = False
        for answer in person["answers"]:
            service_id = str(answer.get("service_id"))
            service = answer["service"]
            service_names[service_id] = _label(service)
            if answer.get("usage_type"):
                usage_counts[answer["usage_type"]] += 1
            if answer.get("usage_type") and answer["usage_type"] != "not_using":
                service_users[service_id].add(employee_id)
                current_users.add(employee_id)
                used_any = True
            if answer.get("future_need_status") == "needed":
                future_need_employees.add(employee_id)
                dept_name = _label(
                    by_id["departments"].get(str(person["employee"].get("department_id"))), "name"
                )
                department_needs[(dept_name, service_id)].add(employee_id)
            if answer.get("current_plan_status") == "selected_plan":
                plan_id = str(answer.get("current_plan_id"))
                current_plan_counts[plan_id] += 1
                plan = plans.get(plan_id, {})
                current_plan_type_counts[str(plan.get("plan_type", "unknown"))] += 1
            target = answer["requested_plan"]
            target_id = (
                str(answer.get("requested_plan_id")) if answer.get("requested_plan_id") else ""
            )
            if answer.get("requested_plan_status") == "selected_plan" and target_id:
                requested_plan_counts[target_id] += 1
                if target.get("plan_type") in {"paid", "organization", "education"}:
                    paid_applicants.add(employee_id)
            decision = _decision(answer, plans)
            decisions[decision] += 1
            if (
                answer.get("current_plan_payer") == "employee"
                and answer.get("company_funding_request") == "requested"
            ):
                personal_transfer += 1
                paid_applicants.add(employee_id)
            if decision == "new_purchase" and target_id:
                plan_new[target_id] += 1
                paid_applicants.add(employee_id)
            elif decision == "upgrade" and target_id:
                plan_upgrade[target_id] += 1
                paid_applicants.add(employee_id)
            for purpose_answer in answer["purposes"]:
                if purpose_answer.get("intent") != "used":
                    continue
                purpose = purpose_answer["purpose"]
                key = str(purpose_answer.get("purpose_id"))
                purpose_users[key].add(employee_id)
                purpose_names[key] = _label(purpose)
            for feature_answer in answer["features"]:
                if feature_answer.get("intent") != "used":
                    continue
                feature = feature_answer["feature"]
                key = (service_id, str(feature_answer.get("feature_id")))
                feature_users[key].add(employee_id)
                feature_names[key] = _label(feature)
        if not used_any and (
            interview.get("confirmed_no_ai_need")
            or (person["answers"] and all(
                answer.get("usage_type") == "not_using" for answer in person["answers"]
            ))
        ):
            non_user_employees.add(employee_id)

    purchase_rows: list[dict[str, Any]] = []
    for plan_id in set(plan_new) | set(plan_upgrade):
        plan = plans.get(plan_id, {})
        request_count = plan_new[plan_id] + plan_upgrade[plan_id]
        if not request_count:
            continue
        service_id = str(plan.get("service_id", ""))
        amount = plan.get("price_amount")
        period = plan.get("billing_period")
        monthly = annual = None
        if amount is not None and period in {"monthly", "annual"}:
            amount = float(amount)
            monthly_unit = amount if period == "monthly" else amount / 12
            annual_unit = amount * 12 if period == "monthly" else amount
            monthly = monthly_unit * request_count
            annual = annual_unit * request_count
        purchase_rows.append(
            {
                "service": service_names.get(service_id, _label(by_id["services"].get(service_id))),
                "plan": _label(plan),
                "plan_id": plan_id,
                "applicants": request_count,
                "new_purchase_requests": plan_new[plan_id],
                "upgrade_requests": plan_upgrade[plan_id],
                "price_amount": amount,
                "currency": plan.get("currency"),
                "estimated_monthly": monthly,
                "estimated_annual": annual,
            }
        )

    def sorted_counts(counter: Counter[str], names: dict[str, str]) -> list[dict[str, Any]]:
        return [
            {"id": key, "name": names.get(key, "نامشخص"), "count": count}
            for key, count in sorted(
                counter.items(), key=lambda item: (-item[1], names.get(item[0], ""))
            )
        ]

    service_chart = sorted_counts(
        Counter({key: len(ids) for key, ids in service_users.items()}), service_names
    )
    current_chart = sorted_counts(
        current_plan_counts, {key: _label(plan) for key, plan in plans.items()}
    )
    requested_chart = sorted_counts(
        requested_plan_counts, {key: _label(plan) for key, plan in plans.items()}
    )
    purpose_chart = sorted_counts(
        Counter({key: len(ids) for key, ids in purpose_users.items()}), purpose_names
    )
    feature_chart = [
        {
            "service": service_names.get(service_id, "نامشخص"),
            "name": feature_names[key],
            "count": len(ids),
        }
        for key, ids in sorted(feature_users.items(), key=lambda item: (-len(item[1]), item[0]))
        for service_id in [key[0]]
    ]
    department_chart = [
        {
            "department": department,
            "service": service_names.get(service_id, "نامشخص"),
            "count": len(ids),
        }
        for (department, service_id), ids in sorted(department_needs.items())
    ]
    progress_chart = [{"date": day, "count": count} for day, count in sorted(by_day.items())]

    complete_count = len(all_complete)
    return {
        "filters": filters,
        "kpis": {
            "unique_employees": len(selected_people),
            "completed_interviews": complete_count,
            "incomplete_interviews": sum(
                1
                for row in selected_people
                if row["interview"] and row["interview"]["status"] == "draft"
            ),
            "current_users": len(current_users),
            "non_user_employees": len(non_user_employees),
            "service_selections": len(decision_answers),
            "services_in_use": len(service_users),
            "future_need_services": sum(
                1 for answer in decision_answers if answer.get("future_need_status") == "needed"
            ),
            "future_need_employees": len(future_need_employees),
            "departments_surveyed": len(surveyed_departments),
            "paid_applicants": len(paid_applicants),
            "purchase_or_upgrade_requests": sum(plan_new.values()) + sum(plan_upgrade.values()),
            "personal_subscriptions_needing_company_funding": personal_transfer,
            "paid_applicant_percent": (len(paid_applicants) / complete_count * 100)
            if complete_count
            else None,
            "paid_applicant_percent_denominator": complete_count,
        },
        "charts": {
            "service_users": service_chart,
            "usage_types": [
                {"id": key, "name": USAGE_LABELS.get(key, key), "count": value}
                for key, value in usage_counts.items()
            ],
            "current_plans": current_chart,
            "current_plan_types": [
                {"id": key, "name": key, "count": count}
                for key, count in current_plan_type_counts.items()
            ],
            "requested_plans": requested_chart,
            "usage_purposes": purpose_chart,
            "features": feature_chart,
            "department_needs": department_chart,
            "purchase_decisions": [
                {"id": key, "name": key, "count": count} for key, count in decisions.items()
            ],
            "collection_progress": progress_chart,
        },
        "purchase_requirements": purchase_rows,
        "meta": {
            "decision_interviews": complete_count,
            "purchase_price_unknown": sum(
                1 for row in purchase_rows if row["price_amount"] is None
            ),
            "money_is_grouped_by_currency": True,
            "currency_conversion_applied": False,
        },
    }
