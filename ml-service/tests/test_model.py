"""Run from the ml-service folder with: python -m pytest"""
import pytest

from app.model import NotEnoughData, next_month, train


def make_months(count, start="2024-01"):
    months = [start]
    while len(months) < count:
        months.append(next_month(months[-1]))
    return months


def test_next_month_moves_to_the_next_year():
    assert next_month("2025-12") == "2026-01"
    assert next_month("2025-01") == "2025-02"


def test_short_history_is_refused():
    with pytest.raises(NotEnoughData):
        train(make_months(8), {1: [5] * 8}, 3, 3)


def test_steady_sales_are_predicted_closely():
    result = train(make_months(24), {1: [20] * 24, 2: [5] * 24}, 3, 3)
    assert result["mae"] < 1
    assert len(result["forecast"]) == 6
    first = [row for row in result["forecast"] if row["productId"] == 1]
    assert [row["month"] for row in first] == ["2026-01", "2026-02", "2026-03"]
    assert all(abs(row["predicted"] - 20) < 2 for row in first)


def test_the_last_months_are_never_used_to_choose_or_train_the_tested_model():
    steady = [10] * 21
    result = train(make_months(24), {1: steady + [100, 100, 100]}, 1, 3)
    # A model that had seen the jump would predict it. This one must not.
    assert all(row["predicted"] < 30 for row in result["evaluation"])


def test_unknown_months_are_reported_and_not_treated_as_zero():
    sales = [10] * 24
    sales[8] = None
    result = train(make_months(24), {1: sales}, 1, 3)
    assert "2024-09" in " ".join(result["warnings"])
    assert result["forecast"][0]["predicted"] > 8


def test_predictions_are_never_negative():
    result = train(make_months(24), {1: list(range(46, -2, -2))}, 6, 3)
    assert all(row["predicted"] >= 0 for row in result["forecast"])
