"""Trains a small model that estimates the units each product sells per month.

How it works
1. Each past month becomes one example. The model sees the sales of the three
   months before it, their average, the time of year and the product.
2. Two kinds of model are compared on older months: ridge regression and a
   random forest. The one with the smaller error is chosen.
3. The chosen model predicts the last months without having seen them. The
   average error there is the MAE reported to the Business Manager.
4. A simple rule (the average of the last three months) is measured in the same
   way. If the model is not better than this rule, a warning says so.
5. The model is trained again on every month and predicts the coming months.
"""
from datetime import datetime, timezone

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

LAGS = 3
VALIDATION_MONTHS = 3
MINIMUM_MONTHS = 12

CANDIDATES = {
    "Ridge regression": lambda: make_pipeline(StandardScaler(), Ridge(alpha=1.0)),
    "Random forest": lambda: RandomForestRegressor(
        n_estimators=200, min_samples_leaf=2, random_state=42
    ),
}


class NotEnoughData(Exception):
    """The sales history is too short for a useful prediction."""


def next_month(month: str) -> str:
    year, number = map(int, month.split("-"))
    return f"{year + number // 12}-{number % 12 + 1:02d}"


def fill_unknown(series):
    """Unknown months copy the last known value, only for use as an input."""
    filled, last = [], 0.0
    for value in series:
        last = last if value is None else float(value)
        filled.append(last)
    return filled


def features(filled, position, month, product_index, product_count):
    """Describes one product in one month with numbers the model can use."""
    recent = filled[position - LAGS : position]
    angle = 2 * np.pi * (int(month[5:]) - 1) / 12
    product = [0.0] * product_count
    product[product_index] = 1.0
    # Sine and cosine place December next to January.
    return [*recent, float(np.mean(recent)), np.sin(angle), np.cos(angle), float(position), *product]


def fit(make_model, months, sales, end):
    """Trains on every known month before position `end`."""
    inputs, targets = [], []
    for index, series in enumerate(sales):
        filled = fill_unknown(series[:end])
        for position in range(LAGS, end):
            if series[position] is not None:
                inputs.append(features(filled, position, months[position], index, len(sales)))
                targets.append(series[position])
    model = make_model()
    model.fit(np.array(inputs), np.array(targets))
    return model


def forecast(model, months, sales, start, steps):
    """Predicts several months ahead. Each prediction feeds the next one."""
    results = []
    for index, series in enumerate(sales):
        filled = fill_unknown(series[:start])
        values = []
        for step in range(steps):
            position = start + step
            row = features(filled, position, months[position], index, len(sales))
            value = max(0.0, float(model.predict(np.array([row]))[0]))
            filled.append(value)
            values.append(value)
        results.append(values)
    return results


def simple_rule(sales, start, steps):
    """The average of the last three months, repeated."""
    return [[float(np.mean(fill_unknown(series[:start])[-LAGS:]))] * steps for series in sales]


def mean_absolute_error(predictions, sales, start):
    errors = [
        abs(value - series[start + step])
        for values, series in zip(predictions, sales)
        for step, value in enumerate(values)
        if series[start + step] is not None
    ]
    return float(np.mean(errors))


def train(months, products, horizon, holdout):
    ids = list(products)
    sales = [products[id_] for id_ in ids]
    total = len(months)
    known = [any(series[i] is not None for series in sales) for i in range(total)]
    if sum(known) < MINIMUM_MONTHS:
        raise NotEnoughData(
            f"Only {sum(known)} months have sales records. At least {MINIMUM_MONTHS} are needed."
        )
    test_start = total - holdout
    if not any(known[test_start:]) or sum(known[:test_start]) < LAGS + 4:
        raise NotEnoughData("The sales records have too many missing months to measure a prediction.")

    # Choose the kind of model on the months just before the final test.
    validation_start = test_start - VALIDATION_MONTHS
    candidates = {}
    for name, make_model in CANDIDATES.items():
        if any(known[validation_start:test_start]) and sum(known[:validation_start]) > LAGS + 1:
            model = fit(make_model, months, sales, validation_start)
            predicted = forecast(model, months, sales, validation_start, VALIDATION_MONTHS)
            candidates[name] = round(mean_absolute_error(predicted, sales, validation_start), 3)
    best = min(candidates, key=candidates.get) if candidates else "Ridge regression"

    # Measure the chosen model on months it has never seen.
    model = fit(CANDIDATES[best], months, sales, test_start)
    tested = forecast(model, months, sales, test_start, holdout)
    mae = mean_absolute_error(tested, sales, test_start)
    baseline = mean_absolute_error(simple_rule(sales, test_start, holdout), sales, test_start)

    # Learn from everything, then look ahead.
    future = []
    for _ in range(horizon):
        future.append(next_month((months + future)[-1]))
    model = fit(CANDIDATES[best], months, sales, total)
    ahead = forecast(model, months + future, sales, total, horizon)

    warnings = []
    if sum(known) < 24:
        warnings.append("Less than two years of sales are available, so yearly seasons cannot be learned well.")
    if not all(known):
        missing = [month for month, has_sales in zip(months, known) if not has_sales]
        warnings.append(f"No records exist for: {', '.join(missing)}. These months were left out.")
    if mae > baseline:
        warnings.append(
            "The average of the last three months was more accurate than this model. Use the estimates with care."
        )

    return {
        "version": datetime.now(timezone.utc).strftime("v%Y%m%d-%H%M%S"),
        "algorithm": best,
        "mae": round(mae, 3),
        "baselineMae": round(baseline, 3),
        "candidates": candidates,
        "warnings": warnings,
        "evaluation": [
            {
                "productId": id_,
                "month": months[test_start + step],
                "predicted": round(value, 2),
                "actual": int(series[test_start + step]),
            }
            for id_, series, values in zip(ids, sales, tested)
            for step, value in enumerate(values)
            if series[test_start + step] is not None
        ],
        "forecast": [
            {"productId": id_, "month": future[step], "predicted": round(value, 2)}
            for id_, values in zip(ids, ahead)
            for step, value in enumerate(values)
        ],
    }
